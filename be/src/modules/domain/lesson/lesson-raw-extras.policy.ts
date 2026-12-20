import { parse } from "yaml"
import { isRecord } from "@modules/platform/primitives"
import { LESSON_BUGS_SOURCE_FOLDER as BUGS_FOLDER } from "./lesson-source-archive.policy"
import type { LessonIssue, LessonSourceFile } from "./lesson-import.contracts"
import type { LessonLocale } from "./lesson.contracts"
import {
    LESSON_ESSENCE_SECTION,
    type LessonBugPack,
    type LessonBugTest,
    type LessonOpenerQuestion,
    type LessonReading,
    type LessonReadingCheck,
} from "./lesson-essential.contracts"
import { LESSON_PATTERN_STATUSES, type LessonPattern, type LessonPatternFile } from "./lesson-pattern.contracts"

/** The issue collector of one raw-lesson conversion. */
export interface RawLessonIssues {
    /** Issues collected so far, in the order they were added. */
    readonly list: Array<LessonIssue>
    /** Records one issue for a file of the lesson, with the field it concerns and its message. */
    add(path: string, field: string, message: string): void
}

/** Creates an empty issue collector for raw-lesson conversion. */
export const createRawLessonIssues = (): RawLessonIssues => {
    const list: Array<LessonIssue> = []
    return {
        list,
        add(path: string, field: string, message: string): void {
            list.push({ path, field, message })
        },
    }
}

/** Formats an unknown scalar or JSON value safely for issue messages. */
export const formatUnknown = (value: unknown): string =>
    typeof value === "string" || typeof value === "number" || typeof value === "boolean"
        ? String(value)
        : JSON.stringify(value)

/** Strips trailing newline characters without regex backtracking. */
export const trimTrailingNewlines = (text: string): string => {
    let end = text.length
    while (end > 0 && text.codePointAt(end - 1) === 10) end -= 1
    return text.slice(0, end)
}

/** Strips leading and trailing slashes without regex backtracking. */
export const trimSlashes = (text: string): string => {
    let start = 0
    let end = text.length
    while (start < end && text.codePointAt(start) === 47) start += 1
    while (end > start && text.codePointAt(end - 1) === 47) end -= 1
    return text.slice(start, end)
}

/** The text of a localized value in one locale, falling back to the other and to an empty text. */
export const rawTextOf = (value: unknown, locale: LessonLocale): string => {
    if (typeof value === "string") return value
    if (!isRecord(value)) return ""
    const own = value[locale]
    const other = value[locale === "vi" ? "en" : "vi"]
    if (typeof own === "string") return own
    return typeof other === "string" ? other : ""
}

type YamlParseOutcome =
    | { readonly ok: true; readonly value: unknown }
    | { readonly ok: false; readonly cause: unknown }

const parseYamlOutcome = (text: string): YamlParseOutcome => {
    try {
        return { ok: true, value: parse(text) }
    } catch (cause) {
        return { ok: false, cause }
    }
}

/** A YAML file of the folder as a record, or null with an issue when it is missing or not a mapping. */
export const rawYamlOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    path: string,
    issues: RawLessonIssues,
): Record<string, unknown> | null => {
    const file = byPath.get(path)
    if (file === undefined) {
        issues.add(path, "", "is missing")
        return null
    }
    const parsed = parseYamlOutcome(file.text)
    if (!parsed.ok) {
        issues.add(path, "", `is not valid yaml: ${String(parsed.cause)}`)
        return null
    }
    if (isRecord(parsed.value)) return parsed.value
    issues.add(path, "", "is not a mapping")
    return null
}

/** A list member of a record as records, or an empty list. */
export const rawRecordsOf = (value: unknown): Array<Record<string, unknown>> =>
    Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => isRecord(item)) : []

/** A text member, or an empty text. */
export const rawStringOf = (value: unknown): string => (typeof value === "string" ? value : "")

/** A list of texts, or an empty list. */
export const rawStringsOf = (value: unknown): Array<string> =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []

const QUIZ_PATH = "sections/1-essential/quiz.yaml"
const BUGS_PATH = "bugs/tests.yaml"
const BUGS_SCHEMA = "starci-next-seed-standard/essentials-bugs@1"
const PATTERNS_PATH = "sections/5-patterns/patterns.yaml"
const PATTERNS_SCHEMA = "starci-next-seed-standard/essentials-patterns@1"
const PATTERN_STACKS: ReadonlyArray<string> = ["nestjs", "go", "spring", "dotnet"]
const BUG_HINTS_MAX = 3
const SLUG_ID = /^[a-z0-9][a-z0-9-]{0,63}$/u
const RUN_PATH = /^[A-Za-z0-9._@-][A-Za-z0-9._@/-]*$/u
const GITHUB_REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/u
const READING_PATH = "sections/2-essence/reading.yaml"
const READING_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u

const neededTextOf = (
    value: unknown,
    locale: LessonLocale,
    path: string,
    field: string,
    issues: RawLessonIssues,
): string => {
    const text = rawTextOf(value, locale)
    if (locale === "vi" && text.trim() === "") issues.add(path, field, "is empty")
    return text
}

const checkSchema = (doc: Record<string, unknown>, path: string, schema: string, issues: RawLessonIssues): void => {
    if (doc.schema !== undefined && doc.schema !== schema)
        issues.add(path, "schema", `is ${formatUnknown(doc.schema)}, not ${schema}`)
}

const viIssues = (locale: LessonLocale, issues: RawLessonIssues): RawLessonIssues =>
    locale === "vi" ? issues : createRawLessonIssues()

const finalIndexOf = (entries: ReadonlyArray<Record<string, unknown>>): number => {
    const marked = entries.findIndex((entry) => entry.final === true)
    if (marked >= 0) return marked
    return entries.length > 1 ? entries.length - 1 : -1
}

const validateBugTestPaths = (entry: Record<string, unknown>, at: string, vi: RawLessonIssues): void => {
    for (const field of ["cwd", "report"] as const) {
        const value = entry[field]
        if (
            value !== undefined &&
            (typeof value !== "string" || !RUN_PATH.test(value) || value.split("/").includes(".."))
        )
            vi.add(BUGS_PATH, `${at}.${field}`, `${formatUnknown(value)} is not a relative path`)
    }
    rawStringsOf(entry.concepts)
        .filter((concept) => !SLUG_ID.test(concept))
        .forEach((concept) => vi.add(BUGS_PATH, `${at}.concepts`, `${concept} is not [a-z0-9-]+`))
}

const validateBugTestHints = (
    entry: Record<string, unknown>,
    at: string,
    isFinal: boolean,
    vi: RawLessonIssues,
): ReadonlyArray<unknown> => {
    if (entry.hints !== undefined && !Array.isArray(entry.hints)) vi.add(BUGS_PATH, `${at}.hints`, "is not a list")
    const hints: ReadonlyArray<unknown> = Array.isArray(entry.hints) ? entry.hints : []
    if (hints.length > BUG_HINTS_MAX)
        vi.add(BUGS_PATH, `${at}.hints`, `holds ${hints.length} hints, not ${BUG_HINTS_MAX} at most`)
    if (hints.length === 0 && !isFinal) vi.add(BUGS_PATH, `${at}.hints`, "holds no hint")
    return hints
}

const bugTestOf = (
    entry: Record<string, unknown>,
    index: number,
    isFinal: boolean,
    opener: ReadonlyArray<LessonOpenerQuestion>,
    locale: LessonLocale,
    issues: RawLessonIssues,
): LessonBugTest => {
    const vi = viIssues(locale, issues)
    const at = `tests[${index}]`
    const id = rawStringOf(entry.id)
    if (!SLUG_ID.test(id)) vi.add(BUGS_PATH, `${at}.id`, `${id} is not an id like ack-lost-retry`)
    const command = rawStringOf(entry.command)
    if (command.trim() === "") vi.add(BUGS_PATH, `${at}.command`, "is empty")
    const essence = typeof entry.essence === "string" ? entry.essence : null
    if (entry.essence !== undefined && entry.essence !== null && typeof entry.essence !== "string")
        vi.add(BUGS_PATH, `${at}.essence`, "is not an opener question id or null")
    if (essence !== null && !opener.some((question) => question.id === essence))
        vi.add(BUGS_PATH, `${at}.essence`, `${essence} is not a question of ${QUIZ_PATH}`)
    const hints = validateBugTestHints(entry, at, isFinal, vi)
    validateBugTestPaths(entry, at, vi)
    return {
        id,
        command,
        essence,
        title: neededTextOf(entry.title, locale, BUGS_PATH, `${at}.title`, issues),
        pass: neededTextOf(entry.pass, locale, BUGS_PATH, `${at}.pass`, issues),
        fail: neededTextOf(entry.fail, locale, BUGS_PATH, `${at}.fail`, issues),
        expected: rawTextOf(entry.expected, locale),
        received: rawTextOf(entry.received, locale),
        hints: hints.map((hint, place) => neededTextOf(hint, locale, BUGS_PATH, `${at}.hints[${place}]`, issues)),
        isFinal,
        concepts: rawStringsOf(entry.concepts),
        ...(typeof entry.cwd === "string" ? { cwd: entry.cwd } : {}),
        ...(typeof entry.report === "string" ? { report: entry.report } : {}),
        ...(typeof entry.timeoutMs === "number" ? { timeoutMs: entry.timeoutMs } : {}),
    }
}

/** Parses `bugs/tests.yaml` for a raw lesson, or null when absent. */
export const rawBugsOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    opener: ReadonlyArray<LessonOpenerQuestion>,
    locale: LessonLocale,
    issues: RawLessonIssues,
): LessonBugPack | null => {
    const vi = viIssues(locale, issues)
    const hasSource = [...byPath.keys()].some((path) => path.startsWith(BUGS_FOLDER))
    if (!byPath.has(BUGS_PATH)) {
        if (hasSource) vi.add(BUGS_FOLDER, "", `has no ${BUGS_PATH}`)
        return null
    }
    const doc = rawYamlOf(byPath, BUGS_PATH, vi)
    if (doc === null) return null
    checkSchema(doc, BUGS_PATH, BUGS_SCHEMA, vi)
    if (!hasSource) vi.add(BUGS_PATH, "", `comes without ${BUGS_FOLDER}`)
    const entries = rawRecordsOf(doc.tests)
    if (entries.length === 0) vi.add(BUGS_PATH, "tests", "holds no test")
    const marked = entries.filter((entry) => entry.final === true).length
    if (marked > 1) vi.add(BUGS_PATH, "tests", `marks ${marked} tests final, not one`)
    const finalIndex = finalIndexOf(entries)
    const tests = entries.map((entry, index) => bugTestOf(entry, index, index === finalIndex, opener, locale, issues))
    tests.forEach((test, index) => {
        if (tests.findIndex((each) => each.id === test.id) !== index)
            vi.add(BUGS_PATH, `tests[${index}].id`, `${test.id} is listed twice`)
    })
    return { tests }
}

const repoOf = (raw: string): string =>
    raw
        .trim()
        .replace(/^https?:\/\//u, "")
        .replace(/^github\.com\//u, "")
        .replace(/\.git$/u, "")
        .replace(/\/$/u, "")

const patternOf = (
    entry: Record<string, unknown>,
    index: number,
    locale: LessonLocale,
    issues: RawLessonIssues,
): LessonPattern => {
    const vi = viIssues(locale, issues)
    const at = `patterns[${index}]`
    const stack = rawStringOf(entry.stack)
    if (!PATTERN_STACKS.includes(stack))
        vi.add(PATTERNS_PATH, `${at}.stack`, `${stack} is not one of ${PATTERN_STACKS.join(", ")}`)
    const status = LESSON_PATTERN_STATUSES.find((each) => each === entry.status) ?? "soon"
    if (entry.status !== status) vi.add(PATTERNS_PATH, `${at}.status`, "is not ready or soon")
    const isReady = status === "ready"
    const repo = repoOf(rawStringOf(entry.repo))
    if (repo !== "" && !GITHUB_REPO.test(repo))
        vi.add(PATTERNS_PATH, `${at}.repo`, `${repo} is not a GitHub owner/name`)
    if (isReady && repo === "") vi.add(PATTERNS_PATH, `${at}.repo`, "is empty for a ready stack")
    const folder = trimSlashes(rawStringOf(entry.path))
    if (folder.split("/").includes("..")) vi.add(PATTERNS_PATH, `${at}.path`, "leaves the repository")
    const answer = (field: "where" | "howFar" | "whenDown"): string =>
        isReady
            ? neededTextOf(entry[field], locale, PATTERNS_PATH, `${at}.${field}`, issues)
            : rawTextOf(entry[field], locale)
    const files = rawRecordsOf(entry.files).map((file): LessonPatternFile => ({
        path: rawStringOf(file.path),
        note: rawTextOf(file.note, locale),
    }))
    if (isReady && files.length === 0) vi.add(PATTERNS_PATH, `${at}.files`, "is empty for a ready stack")
    files.forEach((file, place) => {
        if (file.path.trim() === "") vi.add(PATTERNS_PATH, `${at}.files[${place}].path`, "is empty")
    })
    const snippet = isRecord(entry.snippet)
        ? {
              lang: rawStringOf(entry.snippet.lang),
              file: rawStringOf(entry.snippet.file),
              code: rawStringOf(entry.snippet.code),
          }
        : null
    if (snippet?.code.trim() === "") vi.add(PATTERNS_PATH, `${at}.snippet.code`, "is empty")
    return {
        stack,
        status,
        repo,
        path: folder,
        where: answer("where"),
        howFar: answer("howFar"),
        whenDown: answer("whenDown"),
        files,
        snippet,
    }
}

/** Parses `sections/5-patterns/patterns.yaml` for a raw lesson, or undefined when absent. */
export const rawPatternsOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    locale: LessonLocale,
    issues: RawLessonIssues,
): ReadonlyArray<LessonPattern> | undefined => {
    if (!byPath.has(PATTERNS_PATH)) return undefined
    const vi = viIssues(locale, issues)
    const doc = rawYamlOf(byPath, PATTERNS_PATH, vi)
    if (doc === null) return []
    checkSchema(doc, PATTERNS_PATH, PATTERNS_SCHEMA, vi)
    const entries = rawRecordsOf(doc.patterns)
    if (entries.length === 0) vi.add(PATTERNS_PATH, "patterns", "holds no stack")
    const patterns = entries.map((entry, index) => patternOf(entry, index, locale, issues))
    patterns.forEach((pattern, index) => {
        if (patterns.findIndex((each) => each.stack === pattern.stack) !== index)
            vi.add(PATTERNS_PATH, `patterns[${index}].stack`, `${pattern.stack} is listed twice`)
    })
    return patterns
}

/** Parses `sections/2-essence/reading.yaml` for a raw lesson, or null when absent. */
export const rawReadingOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    locale: LessonLocale,
    issues: RawLessonIssues,
): LessonReading | null => {
    if (!byPath.has(READING_PATH)) return null
    const doc = rawYamlOf(byPath, READING_PATH, issues) ?? {}
    const glossary = rawRecordsOf(doc.glossary).map((entry, index) => {
        const id = rawStringOf(entry.id)
        if (locale === "vi" && !READING_ID.test(id)) issues.add(READING_PATH, `glossary[${index}].id`, "is not an id")
        const term = rawTextOf(entry.term, locale)
        const definition = rawTextOf(entry.definition, locale)
        if (locale === "vi" && (term.trim() === "" || definition.trim() === ""))
            issues.add(READING_PATH, `glossary[${index}]`, "needs a term and a definition")
        return { id, term, definition }
    })
    const checks = rawRecordsOf(doc.checks).map((check, index): LessonReadingCheck => {
        const at = `checks[${index}]`
        const id = rawStringOf(check.id)
        if (locale === "vi" && !READING_ID.test(id)) issues.add(READING_PATH, `${at}.id`, "is not an id")
        const chapter = typeof check.chapter === "number" ? String(check.chapter) : rawStringOf(check.chapter)
        if (locale === "vi" && !/^\d+$/u.test(chapter))
            issues.add(READING_PATH, `${at}.chapter`, "is not a chapter number")
        const options = rawRecordsOf(check.options)
        const correct = options.findIndex((option) => option.correct === true)
        if (locale === "vi" && (options.length < 2 || options.filter((option) => option.correct === true).length !== 1))
            issues.add(READING_PATH, `${at}.options`, "needs two options at least and exactly one correct")
        const explanations = options.map((option) => rawTextOf(option.explanation, locale))
        return {
            id,
            chapter,
            prompt: rawTextOf(check.prompt, locale),
            choices: options.map((option) => rawTextOf(option.text, locale)),
            correctIndex: Math.max(correct, 0),
            explanation: explanations[Math.max(correct, 0)] ?? "",
            choiceExplanations: explanations,
            sectionId: LESSON_ESSENCE_SECTION,
            sectionRef: chapter,
        }
    })
    for (const [field, ids] of [
        ["glossary", glossary.map((entry) => entry.id)],
        ["checks", checks.map((check) => check.id)],
    ] as const)
        ids.forEach((id, index) => {
            if (locale === "vi" && ids.indexOf(id) !== index) issues.add(READING_PATH, field, `id ${id} appears twice`)
        })
    return { glossary, checks }
}
