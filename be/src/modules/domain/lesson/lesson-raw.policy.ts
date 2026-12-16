import { isRecord } from "@modules/platform/primitives"
import { contentHashOf } from "./lesson-draft.policy"
import { groupOf } from "./lesson-group.policy"
import { parseSeparatorFields } from "./separator.policy"
import { LESSON_BUGS_SOURCE_FOLDER as BUGS_FOLDER, sourceCodeOf } from "./lesson-source-archive.policy"
import { topicSourceOf } from "./lesson-topic-file.policy"
import type { LessonTopicCatalog } from "./lesson-topic.contracts"
import type { LessonDraftResult, LessonSourceFile } from "./lesson-import.contracts"
import {
    LESSON_LOCALES,
    type LessonContent,
    type LessonDifficulty,
    type LessonLocale,
    type LessonLocaleDocument,
    type LessonPhase,
    type LessonSection,
} from "./lesson.contracts"
import {
    LESSON_CHALLENGE_LEVELS,
    LESSON_ESSENCE_SECTION,
    LESSON_FIGURE_TONES,
    type LessonChallenge,
    type LessonEssential,
    type LessonHiddenScenario,
    type LessonOpenerEvent,
    type LessonGlossaryEntry,
    type LessonOpenerClosing,
    type LessonOpenerCode,
    type LessonFigureLegendItem,
    type LessonIllustration,
    type LessonOpenerFigure,
    type LessonOpenerInterviewBeats,
    type LessonOpenerStep,
    type LessonOpenerInsight,
    type LessonOpenerQuestion,
    type LessonOpenerStory,
    type LessonScenario,
} from "./lesson-essential.contracts"
import { LESSON_CHALLENGE_POINTS, LESSON_OPENER_SIZE } from "./lesson-essential.policy"
import {
    createRawLessonIssues,
    type RawLessonIssues as Issues,
    formatUnknown,
    rawBugsOf as bugsOf,
    rawPatternsOf as patternsOf,
    rawReadingOf as readingOf,
    rawRecordsOf as recordsOf,
    rawStringOf as stringOf,
    rawStringsOf as stringsOf,
    rawTextOf as textOf,
    rawYamlOf as yamlOf,
    trimTrailingNewlines,
} from "./lesson-raw-extras.policy"

/**
 * The topic-based lesson format of starci-next-seed-standard (`raw/essentials/<topic>/<lesson>/`, owner 2026-11-17), converted
 * to the records the app stores: `vi.md` and `en.md` (separator fields), `sections/{1-essential,2-source,3-scenarios,4-apply}`
 * (one per part), `sections/1-essential/quiz.yaml` (the opener), `scenarios.yaml` (scenarios, invariants, how the source
 * runs), `sections/4-apply/challenges.yaml` (the ladder), `hidden/challenge-scenarios.yaml` and `hidden/essence-answers.yaml`
 * (grading, never sent to a page), `hidden/tests/` (the hidden test sources) and `source/` (the one part a learner pulls).
 * `convertRawLesson` is pure: files in, a draft or the issues out; the importer and the seed adapter both call it.
 */

interface PartSectionSpec {
    readonly id: string
    readonly phase: LessonPhase
}

/** The four part sections in order, with the phase each is stored under (the article of Core is the explain phase). */
const PART_SECTIONS: ReadonlyArray<PartSectionSpec> = [
    { id: "1-essential", phase: "explain" },
    { id: "2-source", phase: "explore" },
    { id: "3-scenarios", phase: "apply" },
    { id: "4-apply", phase: "reflect" },
]

/** What the converter is given: where the lesson sits and every file of its folder (paths relative to it). */
export interface RawLessonInput {
    /** The topic folder (`api-reliability`). */
    readonly topic: string
    /** The lesson folder (`outbox-idempotency`), which is the lesson id. */
    readonly folder: string
    /** Every file of the lesson folder. */
    readonly files: ReadonlyArray<LessonSourceFile>
    /** The text of the topic's `topic.yaml`, when the topic folder has one; it wins over the catalog entry of the topic. */
    readonly topicFile?: string | null
}

/** True when a lesson folder is in the topic-based format: it holds `scenarios.yaml` and `sections/1-essential`. */
export const isRawLesson = (files: ReadonlyArray<LessonSourceFile>): boolean =>
    files.some((file) => file.path === "scenarios.yaml") &&
    files.some((file) => file.path.startsWith("sections/1-essential/"))

/** The separator fields of a markdown file, or null with an issue when it is missing. */
const fieldsOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    path: string,
    issues: Issues,
): Readonly<Record<string, string>> | null => {
    const file = byPath.get(path)
    if (file === undefined) {
        issues.add(path, "", "is missing")
        return null
    }
    const parsed = parseSeparatorFields(file.text)
    parsed.problems.forEach((problem) => issues.add(path, "", problem))
    return parsed.fields
}

/** The path of the opener file. */
const QUIZ_PATH = "sections/1-essential/quiz.yaml"

/** The time an event of the story happens at, as the timeline labels it: `21:03`, `09:15`. */
const EVENT_AT = /^([01]?\d|2[0-3]):[0-5]\d$/u

/** The text of a localized field, with an issue (Vietnamese only, like the other opener checks) when it is empty. */
const requiredTextOf = (value: unknown, locale: LessonLocale, field: string, issues: Issues): string => {
    const text = textOf(value, locale)
    if (locale === "vi" && text.trim() === "") issues.add(QUIZ_PATH, field, "is empty")
    return text
}

/**
 * The situation the opener tells (`story: { title, body, hook?, closing? }` at the top of `quiz.yaml`), or null when the file has
 * none: a lesson written before the story still imports. When present, the title and the body are needed.
 */
const storyOf = (quiz: Record<string, unknown>, locale: LessonLocale, issues: Issues): LessonOpenerStory | null => {
    if (quiz.story === undefined) return null
    if (!isRecord(quiz.story)) {
        if (locale === "vi") issues.add(QUIZ_PATH, "story", "is not a mapping of title and body")
        return null
    }
    const company =
        quiz.story.company === undefined ? "" : requiredTextOf(quiz.story.company, locale, "story.company", issues)
    const facts = Array.isArray(quiz.story.facts)
        ? quiz.story.facts.map((fact) => textOf(fact, locale)).filter((fact) => fact !== "")
        : []
    const system = figureOf(quiz.system, locale, "system", ["flowchart"], issues)
    const glossary = glossaryOf(quiz.glossary, locale, issues)
    const hook = quiz.story.hook === undefined ? "" : requiredTextOf(quiz.story.hook, locale, "story.hook", issues)
    const closing = closingOf(quiz.story.closing, locale, issues)
    const illustration = illustrationOf(quiz.story.illustration, locale, "story.illustration", issues)
    return {
        title: requiredTextOf(quiz.story.title, locale, "story.title", issues),
        body: requiredTextOf(quiz.story.body, locale, "story.body", issues),
        ...(hook === "" ? {} : { hook }),
        ...(closing === undefined ? {} : { closing }),
        ...(company === "" ? {} : { company }),
        ...(facts.length === 0 ? {} : { facts }),
        ...(system === undefined ? {} : { system }),
        ...(glossary.length === 0 ? {} : { glossary }),
        ...(illustration === undefined ? {} : { illustration }),
    }
}

/** The staticsKey of a lesson picture: an image of the app's `statics/art/lessons/`, never a URL. */
const ILLUSTRATION_KEY = /^art\/lessons\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\.(?:webp|png)$/u

/**
 * A picture of the opener (`illustration: { key, alt }`), or undefined when absent: the key names an image under the app's
 * `statics/art/lessons/`, and the alt text is needed.
 */
const illustrationOf = (
    value: unknown,
    locale: LessonLocale,
    field: string,
    issues: Issues,
): LessonIllustration | undefined => {
    if (value === undefined) return undefined
    if (!isRecord(value)) {
        if (locale === "vi") issues.add(QUIZ_PATH, field, "is not a mapping of key and alt")
        return undefined
    }
    const key = stringOf(value.key)
    if (locale === "vi" && !ILLUSTRATION_KEY.test(key))
        issues.add(QUIZ_PATH, `${field}.key`, `${key} is not an image under art/lessons/ (.webp or .png)`)
    return { key, alt: requiredTextOf(value.alt, locale, `${field}.alt`, issues) }
}

/** The legend of a figure (`legend: [{ tone, label }]`): each tone one of {@link LESSON_FIGURE_TONES}, each label needed. */
const legendOf = (value: unknown, locale: LessonLocale, field: string, issues: Issues): Array<LessonFigureLegendItem> =>
    recordsOf(value).flatMap((item, index) => {
        const rawTone = stringOf(item.tone)
        const tone = LESSON_FIGURE_TONES.find((each) => each === rawTone)
        if (tone === undefined) {
            if (locale === "vi")
                issues.add(
                    QUIZ_PATH,
                    `${field}[${index}].tone`,
                    `${rawTone} is not one of ${LESSON_FIGURE_TONES.join(", ")}`,
                )
            return []
        }
        return [{ tone, label: requiredTextOf(item.label, locale, `${field}[${index}].label`, issues) }]
    })

/** The closing of the opener (`story.closing: { body, question }`), or undefined when absent; both texts are needed when present. */
const closingOf = (value: unknown, locale: LessonLocale, issues: Issues): LessonOpenerClosing | undefined => {
    if (value === undefined) return undefined
    if (!isRecord(value)) {
        if (locale === "vi") issues.add(QUIZ_PATH, "story.closing", "is not a mapping of body and question")
        return undefined
    }
    return {
        body: requiredTextOf(value.body, locale, "story.closing.body", issues),
        question: requiredTextOf(value.question, locale, "story.closing.question", issues),
    }
}

/** A Mermaid figure with its caption (`{ diagram, caption }`), or undefined when absent; both are needed when present. */
const figureOf = (
    value: unknown,
    locale: LessonLocale,
    field: string,
    kinds: ReadonlyArray<string>,
    issues: Issues,
): LessonOpenerFigure | undefined => {
    if (value === undefined) return undefined
    if (!isRecord(value)) {
        if (locale === "vi") issues.add(QUIZ_PATH, field, "is not a mapping of diagram and caption")
        return undefined
    }
    const legend = legendOf(value.legend, locale, `${field}.legend`, issues)
    return {
        diagram: diagramOf(value.diagram, locale, `${field}.diagram`, issues, kinds) ?? "",
        caption: requiredTextOf(value.caption, locale, `${field}.caption`, issues),
        ...(legend.length === 0 ? {} : { legend }),
    }
}

/**
 * The lesson's glossary (`glossary: [{ term, definition, more? }]`): one line per term, in the order written; `more` is Learn more, a few
 * sentences and one fenced demo code block.
 */
const glossaryOf = (value: unknown, locale: LessonLocale, issues: Issues): Array<LessonGlossaryEntry> =>
    recordsOf(value).map((entry, index) => {
        const more = entry.more === undefined ? "" : requiredTextOf(entry.more, locale, `glossary[${index}].more`, issues)
        return {
            term: stringOf(entry.term),
            definition: requiredTextOf(entry.definition, locale, `glossary[${index}].definition`, issues),
            ...(more === "" ? {} : { more }),
        }
    })

/** The texts of a list of localized texts (`steps`), empty ones dropped. */
const textsOf = (value: unknown, locale: LessonLocale): Array<string> =>
    Array.isArray(value) ? value.map((each) => textOf(each, locale)).filter((each) => each !== "") : []

/**
 * Step-by-step (`happened: [{ who?, text, state?, group?, fault? }]`): the rows of the walk-through table, a `group` starting a new
 * group of rows, the faulty one marked.
 */
const happenedOf = (value: unknown, locale: LessonLocale): Array<LessonOpenerStep> =>
    recordsOf(value).map((step) => {
        const state = textOf(step.state, locale)
        const group = textOf(step.group, locale)
        return {
            who: textOf(step.who, locale),
            text: textOf(step.text, locale),
            isFault: step.fault === true,
            ...(state === "" ? {} : { state }),
            ...(group === "" ? {} : { group }),
        }
    })

/** The interview answer in four beats (`interview: { symptom, cause, fix, cost }`), or undefined for a one-text answer. */
const beatsOf = (
    value: unknown,
    locale: LessonLocale,
    field: string,
    issues: Issues,
): LessonOpenerInterviewBeats | undefined => {
    if (!isRecord(value) || value.symptom === undefined) return undefined
    return {
        symptom: requiredTextOf(value.symptom, locale, `${field}.symptom`, issues),
        cause: requiredTextOf(value.cause, locale, `${field}.cause`, issues),
        fix: requiredTextOf(value.fix, locale, `${field}.fix`, issues),
        cost: requiredTextOf(value.cost, locale, `${field}.cost`, issues),
    }
}

/** The development a question adds to the story (`event: { at, text }`), or undefined when the question has none. */
const eventOf = (
    question: Record<string, unknown>,
    at: string,
    locale: LessonLocale,
    issues: Issues,
): LessonOpenerEvent | undefined => {
    if (question.event === undefined) return undefined
    if (!isRecord(question.event)) {
        if (locale === "vi") issues.add(QUIZ_PATH, `${at}.event`, "is not a mapping of at and text")
        return undefined
    }
    const time = stringOf(question.event.at)
    if (locale === "vi" && !EVENT_AT.test(time))
        issues.add(QUIZ_PATH, `${at}.event.at`, `${time} is not a time like 21:03`)
    return { at: time, text: requiredTextOf(question.event.text, locale, `${at}.event.text`, issues) }
}

const pickOptionalTexts = <K extends string>(
    source: Record<string, unknown>,
    keys: ReadonlyArray<K>,
    prefix: string,
    locale: LessonLocale,
    issues: Issues,
): Partial<Record<K, string>> => {
    const out: Partial<Record<K, string>> = {}
    for (const key of keys) {
        if (source[key] === undefined) continue
        const text = requiredTextOf(source[key], locale, `${prefix}.${key}`, issues)
        if (text !== "") out[key] = text
    }
    return out
}

const optionalInsightFieldsOf = (
    insight: Record<string, unknown>,
    at: string,
    locale: LessonLocale,
    issues: Issues,
): Partial<LessonOpenerInsight> => {
    const texts = pickOptionalTexts(
        insight,
        ["fix", "cost", "diagramCaption", "analogy", "term", "stateLabel"],
        `${at}.insight`,
        locale,
        issues,
    )
    const diagram = diagramOf(insight.diagram, locale, `${at}.insight.diagram`, issues)
    const code = codeOf(insight.code, locale, `${at}.insight.code`, issues)
    const happened = happenedOf(insight.happened, locale)
    return {
        ...texts,
        ...(happened.length === 0 ? {} : { happened }),
        ...(diagram === undefined ? {} : { diagram }),
        ...(code === undefined ? {} : { code }),
    }
}

/**
 * The explanation of the right option (`insight: { essence, why, interview, analogy?, term?, stateLabel?, happened?, fix?, cost?, ... }`),
 * or undefined when the question has none.
 */
const insightOf = (
    question: Record<string, unknown>,
    at: string,
    locale: LessonLocale,
    issues: Issues,
): LessonOpenerInsight | undefined => {
    if (question.insight === undefined) return undefined
    if (!isRecord(question.insight)) {
        if (locale === "vi") issues.add(QUIZ_PATH, `${at}.insight`, "is not a mapping of essence, why and interview")
        return undefined
    }
    const insight = question.insight
    const beats = beatsOf(insight.interview, locale, `${at}.insight.interview`, issues)
    return {
        essence: requiredTextOf(insight.essence, locale, `${at}.insight.essence`, issues),
        // The four-beat form may leave "why" out: the walk-through table, fix and cost tell it.
        why:
            beats === undefined
                ? requiredTextOf(insight.why, locale, `${at}.insight.why`, issues)
                : textOf(insight.why, locale),
        interview:
            beats === undefined
                ? requiredTextOf(insight.interview, locale, `${at}.insight.interview`, issues)
                : [beats.symptom, beats.cause, beats.fix, beats.cost].join(" "),
        ...(beats === undefined ? {} : { interviewBeats: beats }),
        ...optionalInsightFieldsOf(insight, at, locale, issues),
    }
}

/**
 * The demo code of a question (`insight.code: { file, lang, code, note }`): the lines of the lesson's source (or of its buggy copy) that
 * show the essence, the file they come from and one line on what to look at; released with the insight. Undefined when it has none.
 */
const codeOf = (value: unknown, locale: LessonLocale, field: string, issues: Issues): LessonOpenerCode | undefined => {
    if (value === undefined) return undefined
    if (!isRecord(value)) {
        if (locale === "vi") issues.add(QUIZ_PATH, field, "is not a mapping of file, lang, code and note")
        return undefined
    }
    const file = stringOf(value.file)
    if (locale === "vi" && !/^(source|bugs\/source)\//u.test(file))
        issues.add(QUIZ_PATH, `${field}.file`, `${file} is not a file of source/ or bugs/source/`)
    const start = typeof value.start === "number" && Number.isInteger(value.start) && value.start > 0 ? value.start : 1
    const highlight = Array.isArray(value.highlight)
        ? value.highlight.filter((line): line is number => typeof line === "number" && Number.isInteger(line))
        : []
    return {
        file,
        lang: stringOf(value.lang),
        start,
        highlight,
        code: trimTrailingNewlines(requiredTextOf(value.code, locale, `${field}.code`, issues)),
        note: requiredTextOf(value.note, locale, `${field}.note`, issues),
    }
}

/** The Mermaid kinds an opener figure may be: what happened in order, the parts and their paths, or the states of a row. */
const DIAGRAM_KINDS: ReadonlyArray<string> = ["sequenceDiagram", "flowchart", "stateDiagram-v2"]

/**
 * The one figure of a question (`insight.diagram`, Mermaid text released with the insight, so it never shows before the right pick), or
 * undefined when the question has none. Its first line names one of {@link DIAGRAM_KINDS}.
 */
const diagramOf = (
    value: unknown,
    locale: LessonLocale,
    field: string,
    issues: Issues,
    kinds: ReadonlyArray<string> = DIAGRAM_KINDS,
): string | undefined => {
    if (value === undefined) return undefined
    const text = textOf(value, locale).trim()
    const kind = text.split(/\s/u, 1)[0] ?? ""
    if (locale === "vi" && !kinds.includes(kind))
        issues.add(QUIZ_PATH, field, `is not Mermaid text that opens with ${kinds.join(", ")}`)
    return text === "" ? undefined : text
}

const optionalOpenerFieldsOf = (
    question: Record<string, unknown>,
    at: string,
    locale: LessonLocale,
    issues: Issues,
): Partial<LessonOpenerQuestion> => {
    const texts = pickOptionalTexts(
        question,
        ["title", "symptom", "probe", "technical", "contextCaption", "condition"],
        at,
        locale,
        issues,
    )
    const steps = textsOf(question.steps, locale)
    const event = eventOf(question, at, locale, issues)
    const insight = insightOf(question, at, locale, issues)
    const illustration = illustrationOf(question.illustration, locale, `${at}.illustration`, issues)
    const contextDiagram = diagramOf(question.contextDiagram, locale, `${at}.contextDiagram`, issues, ["flowchart"])
    return {
        ...texts,
        ...(typeof question.readSection === "string" ? { sectionRef: question.readSection } : {}),
        ...(typeof question.scenario === "string" ? { scenarioId: question.scenario } : {}),
        ...(event === undefined ? {} : { event }),
        ...(insight === undefined ? {} : { insight }),
        ...(contextDiagram === undefined ? {} : { contextDiagram }),
        ...(steps.length === 0 ? {} : { steps }),
        ...(illustration === undefined ? {} : { illustration }),
    }
}

/**
 * The opener of `quiz.yaml`: five questions, one right option each, an explanation per option, a section and a scenario; with the
 * story, each question may carry the event it adds to the story and the insight its right option releases.
 */
const openerOf = (quiz: Record<string, unknown>, locale: LessonLocale, issues: Issues): Array<LessonOpenerQuestion> => {
    const questions = recordsOf(quiz.questions)
    if (locale === "vi" && questions.length !== LESSON_OPENER_SIZE)
        issues.add(QUIZ_PATH, "questions", `holds ${questions.length} questions, not ${LESSON_OPENER_SIZE}`)
    return questions.map((question, index) => {
        const at = `questions[${index}]`
        const options = recordsOf(question.options)
        const correct = options.findIndex((option) => option.correct === true)
        if (locale === "vi" && (options.length < 2 || options.filter((option) => option.correct === true).length !== 1))
            issues.add(QUIZ_PATH, `${at}.options`, "needs two options at least and exactly one correct")
        const explanations = options.map((option) => textOf(option.explanation, locale))
        return {
            id: stringOf(question.id),
            prompt: textOf(question.prompt, locale),
            choices: options.map((option) => textOf(option.text, locale)),
            correctIndex: Math.max(correct, 0),
            explanation: explanations[Math.max(correct, 0)] ?? "",
            choiceExplanations: explanations,
            sectionId: "1-essential",
            ...optionalOpenerFieldsOf(question, at, locale, issues),
        }
    })
}

/**
 * The scenarios of `scenarios.yaml`, in teaching order; the brief is also the fault the page shows. `expected` (what a correct
 * system prints, one text or `{ vi, en }`) and `invariant` (the id of the rule the scenario judges) are read when the file has them.
 */
const scenariosOf = (doc: Record<string, unknown>, locale: LessonLocale): Array<LessonScenario> =>
    recordsOf(doc.scenarios).map((scenario) => ({
        id: stringOf(scenario.id),
        title: stringOf(scenario.title),
        fault: stringOf(scenario.brief),
        brief: stringOf(scenario.brief),
        command: stringOf(scenario.command),
        expected: textOf(scenario.expected, locale),
        invariant: stringOf(scenario.invariant),
        concepts: stringsOf(scenario.concepts),
        ...(typeof scenario.cwd === "string" ? { cwd: scenario.cwd } : {}),
        ...(typeof scenario.report === "string" ? { report: scenario.report } : {}),
        ...(typeof scenario.timeoutMs === "number" ? { timeoutMs: scenario.timeoutMs } : {}),
        guards: recordsOf(scenario.guards).map((guard) => ({
            name: stringOf(guard.name),
            env: stringOf(guard.env),
            ...(typeof guard.off === "string" ? { off: guard.off } : {}),
        })),
    }))

/** The hidden scenarios of one tier: the brief from the ladder, the test file from `hidden/challenge-scenarios.yaml`. */
const hiddenOf = (
    tier: Record<string, unknown>,
    plan: Record<string, unknown> | undefined,
    locale: LessonLocale,
    byPath: ReadonlyMap<string, LessonSourceFile>,
    issues: Issues,
): Array<LessonHiddenScenario> => {
    const file = stringOf(plan?.file)
    const writeTo = stringOf(plan?.writeTo)
    if (plan !== undefined && file !== "" && !byPath.has(file))
        issues.add("hidden/challenge-scenarios.yaml", "file", `${file} is not in the folder`)
    // One test file holds every hidden scenario of a tier: it travels once, with the first scenario, so the CLI writes it once.
    return recordsOf(tier.hiddenScenarios).map((hidden, index) => {
        const id = stringOf(hidden.id)
        return {
            id,
            title: textOf(hidden.brief, locale),
            brief: textOf(hidden.brief, locale),
            concepts: stringsOf(hidden.concepts),
            // The command the ladder names (`command` of the hidden scenario) wins; without one it is the runner's own form.
            command: stringOf(hidden.command) === "" ? `npm test -- --scenario ${id}` : stringOf(hidden.command),
            ...(file === "" || writeTo === "" || index > 0 ? {} : { files: [{ path: writeTo, from: file }] }),
        }
    })
}

/** The ladder of `challenges.yaml`, with the essence answers of `hidden/essence-answers.yaml` turned into right indexes. */
const challengesOf = (
    doc: Record<string, unknown>,
    plans: Record<string, unknown> | null,
    answers: Record<string, unknown>,
    locale: LessonLocale,
    byPath: ReadonlyMap<string, LessonSourceFile>,
    issues: Issues,
): Array<LessonChallenge> =>
    recordsOf(doc.tiers).flatMap((tier, index) => {
        const level = LESSON_CHALLENGE_LEVELS.find((each) => each === tier.tier)
        if (level === undefined) {
            issues.add(
                "sections/4-apply/challenges.yaml",
                `tiers[${index}].tier`,
                "is not easy, medium, hard or insane",
            )
            return []
        }
        const plan = recordsOf(plans?.tiers).find((each) => each.tier === level)
        const rubric = recordsOf(tier.rubric).map((criterion) => ({
            id: stringOf(criterion.id),
            criterion: textOf(criterion.criterion, locale),
            points: typeof criterion.score === "number" ? criterion.score : 0,
            ...(criterion.critical === true ? { isCritical: true } : {}),
        }))
        const total = rubric.reduce((sum, criterion) => sum + criterion.points, 0)
        if (locale === "vi" && total !== LESSON_CHALLENGE_POINTS)
            issues.add("sections/4-apply/challenges.yaml", `tiers[${index}].rubric`, `adds up to ${total}, not 100`)
        const questions = recordsOf(tier.essence).map((question): LessonOpenerQuestion => {
            const options = recordsOf(question.options)
            const answer = answers[stringOf(question.id)]
            const correct = options.findIndex((option) => option.id === answer)
            if (locale === "vi" && correct < 0)
                issues.add("hidden/essence-answers.yaml", stringOf(question.id), "names no option of the question")
            if (
                question.writtenRequired !== undefined &&
                typeof question.writtenRequired !== "boolean" &&
                locale === "vi"
            )
                issues.add(
                    "sections/4-apply/challenges.yaml",
                    `tiers[${index}].essence.${stringOf(question.id)}.writtenRequired`,
                    "is not true or false",
                )
            return {
                id: stringOf(question.id),
                prompt: textOf(question.prompt, locale),
                choices: options.map((option) => textOf(option.text, locale)),
                correctIndex: Math.max(correct, 0),
                explanation: "",
                ...(tier.writtenRequired === true || question.writtenRequired === true
                    ? { writtenRequired: true }
                    : {}),
            }
        })
        if (tier.writtenRequired !== undefined && typeof tier.writtenRequired !== "boolean" && locale === "vi")
            issues.add("sections/4-apply/challenges.yaml", `tiers[${index}].writtenRequired`, "is not true or false")
        if (tier.writtenRequired === true && questions.length === 0 && locale === "vi")
            issues.add(
                "sections/4-apply/challenges.yaml",
                `tiers[${index}].writtenRequired`,
                "asks a written explanation of the essence questions, but the tier has none",
            )
        const challenge: LessonChallenge = {
            id: level,
            level,
            title: textOf(tier.title, locale),
            brief: textOf(tier.contract ?? tier.title, locale),
            rubric,
            hidden: hiddenOf(tier, plan, locale, byPath, issues),
            questions,
            ...(questions.some((question) => question.writtenRequired === true) ? { writtenRequired: true } : {}),
        }
        return [challenge]
    })

/** The four-part fields of one locale. */
const essentialOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    locale: LessonLocale,
    issues: Issues,
): LessonEssential => {
    const quiz = yamlOf(byPath, QUIZ_PATH, issues) ?? {}
    const scenarios = yamlOf(byPath, "scenarios.yaml", issues) ?? {}
    const ladder = byPath.has("sections/4-apply/challenges.yaml")
        ? yamlOf(byPath, "sections/4-apply/challenges.yaml", issues)
        : null
    const plans = byPath.has("hidden/challenge-scenarios.yaml")
        ? yamlOf(byPath, "hidden/challenge-scenarios.yaml", issues)
        : null
    const answers = byPath.has("hidden/essence-answers.yaml")
        ? yamlOf(byPath, "hidden/essence-answers.yaml", issues)
        : null
    const source = isRecord(scenarios.source) ? scenarios.source : {}
    const publicInvariants = isRecord(scenarios.invariants) ? scenarios.invariants : {}
    // The laws only the hidden challenge scenarios judge stay out of the public list: their names hint at the hidden tests.
    const hiddenInvariants = Object.entries(isRecord(plans?.invariants) ? plans.invariants : {}).filter(
        ([id]) => !Object.hasOwn(publicInvariants, id),
    )
    const opener = openerOf(quiz, locale, issues)
    const bugs = bugsOf(byPath, opener, locale, issues)
    const patterns = patternsOf(byPath, locale, issues)
    const reading = readingOf(byPath, locale, issues)
    const answerMap = isRecord(answers?.answers) ? answers.answers : {}
    return {
        story: storyOf(quiz, locale, issues),
        opener,
        source: {
            langs: ["typescript"],
            ...(typeof source.dir === "string" ? { dir: source.dir } : {}),
            ...(typeof source.compose === "string" ? { compose: source.compose } : {}),
            ...(typeof source.project === "string" ? { project: source.project } : {}),
        },
        invariants: Object.entries(publicInvariants).map(([id, text]) => ({ id, text: stringOf(text) })),
        hiddenInvariants: hiddenInvariants.map(([id, text]) => ({ id, text: stringOf(text) })),
        architecture: null,
        codeWalk: [],
        scenarios: scenariosOf(scenarios, locale),
        challenges:
            ladder === null ? [] : challengesOf(ladder, plans, answerMap, locale, byPath, issues),
        ...(bugs === null ? {} : { bugs }),
        ...(patterns === undefined ? {} : { patterns }),
        ...(reading === null ? {} : { reading }),
    }
}

/** The hidden test sources attached to the challenges, from the folder. */
const withHiddenTexts = (
    essential: LessonEssential,
    byPath: ReadonlyMap<string, LessonSourceFile>,
): LessonEssential => ({
    ...essential,
    challenges: essential.challenges.map((challenge) => ({
        ...challenge,
        hidden: (challenge.hidden ?? []).map((hidden) => ({
            ...hidden,
            files: (hidden.files ?? []).map((file) => ({ ...file, content: byPath.get(file.from)?.text ?? "" })),
        })),
    })),
})

/** The four part sections of one locale, from `sections/<part>/<locale>.md`. */
const sectionsOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    locale: LessonLocale,
    issues: Issues,
): Array<LessonSection> => [
    ...PART_SECTIONS.flatMap((part, index) => {
        const fields = fieldsOf(byPath, `sections/${part.id}/${locale}.md`, issues)
        if (fields === null) return []
        return [
            {
                id: part.id,
                title: fields.title ?? part.id,
                phase: part.phase,
                sortIndex: index + 1,
                body: fields.body ?? "",
            },
        ]
    }),
    ...essenceSectionOf(byPath, locale, issues),
]

/**
 * The practice-led Core reading (`sections/2-essence/<locale>.md`, separator fields), or none for a lesson written before it.
 * When one locale has it, both need it. It sorts after the four part sections and is read under the `2-source` part.
 */
const essenceSectionOf = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    locale: LessonLocale,
    issues: Issues,
): Array<LessonSection> => {
    const path = `sections/${LESSON_ESSENCE_SECTION}/${locale}.md`
    if (!LESSON_LOCALES.some((each) => byPath.has(`sections/${LESSON_ESSENCE_SECTION}/${each}.md`))) return []
    const fields = fieldsOf(byPath, path, issues)
    if (fields === null) return []
    if ((fields.body ?? "").trim() === "") issues.add(path, "body", "is empty")
    return [
        {
            id: LESSON_ESSENCE_SECTION,
            title: fields.title ?? LESSON_ESSENCE_SECTION,
            phase: "explore",
            sortIndex: PART_SECTIONS.length + 1,
            body: fields.body ?? "",
        },
    ]
}

/** A whole number field, or the fallback. */
const numberOf = (raw: string | undefined, fallback: number): number =>
    raw !== undefined && /^\d+$/u.test(raw.trim()) ? Number(raw.trim()) : fallback

/** The difficulty a root names, or intermediate. */
const difficultyOf = (raw: string | undefined): LessonDifficulty =>
    raw === "foundation" || raw === "advanced" ? raw : "intermediate"

/** The stored document of one locale. */
const documentOf = (
    fields: Readonly<Record<string, string>>,
    sections: Array<LessonSection>,
    essential: LessonEssential,
): LessonLocaleDocument => ({
    title: fields.title ?? "",
    description: fields.description ?? "",
    body: fields.body ?? "",
    ...(fields.isPremium === "true" || fields.isPremium === "false" ? { isPremium: fields.isPremium === "true" } : {}),
    learningOutcomes: [],
    prerequisites: [],
    references: [],
    retrieval: [],
    sections,
    essential,
})

/** The structural lines two locales must share: question shapes, scenario ids and commands, rubric points. */
const structureOf = (essential: LessonEssential, sections: ReadonlyArray<LessonSection>): Array<string> => [
    ...sections.map((section) => `section ${section.id}`),
    ...essential.opener.map(
        (question) =>
            `q ${question.id} ${question.choices.length} ${question.correctIndex} ${question.event?.at ?? ""} ${String(question.insight !== undefined)} ${String(question.insight?.diagram !== undefined)} ${question.insight?.code?.file ?? ""} ${String(question.title !== undefined)}`,
    ),
    `story ${String(essential.story !== null && essential.story !== undefined)}`,
    ...essential.challenges.flatMap((challenge) => [
        `c ${challenge.id} ${challenge.rubric.map((criterion) => criterion.points).join(",")}`,
        ...(challenge.questions ?? []).map(
            (question) => `e ${question.id} ${question.choices.length} ${String(question.writtenRequired === true)}`,
        ),
        `w ${challenge.id} ${String(challenge.writtenRequired === true)}`,
    ]),
    ...(essential.bugs?.tests ?? []).map(
        (test) => `bug ${test.id} ${test.command} ${test.essence ?? ""} ${test.hints.length} ${String(test.isFinal)}`,
    ),
    ...(essential.patterns ?? []).map(
        (pattern) =>
            `pattern ${pattern.stack} ${pattern.status} ${pattern.repo} ${pattern.path} ${pattern.files.map((file) => file.path).join(",")}`,
    ),
]

interface ConvertedLocaleDoc {
    readonly essential: LessonEssential
    readonly sections: Array<LessonSection>
}

const buildConvertedLocaleDoc = (
    byPath: ReadonlyMap<string, LessonSourceFile>,
    locale: LessonLocale,
    issues: Issues,
): ConvertedLocaleDoc => ({
    essential: withHiddenTexts(essentialOf(byPath, locale, issues), byPath),
    sections: sectionsOf(byPath, locale, issues),
})

/**
 * Converts one lesson folder of the topic-based format into the draft the importer stores: both locales with the four part
 * sections and the four-part fields, the `source/` code (only it; `hidden/` stays server-side as the hidden scenarios' files and
 * the right answers), the topic from the folder and the hashes of every file. Answers the issues instead when any blocks it.
 */
export const convertRawLesson = (input: RawLessonInput, catalog: LessonTopicCatalog): LessonDraftResult => {
    const issues = createRawLessonIssues()
    const byPath = new Map(input.files.map((file) => [file.path, file]))
    const roots = Object.fromEntries(LESSON_LOCALES.map((locale) => [locale, fieldsOf(byPath, `${locale}.md`, issues)]))
    const docs: Record<LessonLocale, ConvertedLocaleDoc> = {
        vi: buildConvertedLocaleDoc(byPath, "vi", issues),
        en: buildConvertedLocaleDoc(byPath, "en", issues),
    }
    const scenarioDoc = yamlOf(new Map(byPath), "scenarios.yaml", createRawLessonIssues())
    if (scenarioDoc?.lessonId !== undefined && scenarioDoc.lessonId !== input.folder)
        issues.add(
            "scenarios.yaml",
            "lessonId",
            `is ${formatUnknown(scenarioDoc.lessonId)}, the folder is ${input.folder}`,
        )
    // The topic is content: `<topic>/topic.yaml` first, the catalog of the code for a topic that has no file.
    const topicFile = input.topicFile === undefined || input.topicFile === null ? null : topicSourceOf(input.topicFile)
    if (topicFile?.issue !== undefined && topicFile.issue !== null) issues.add("topic.yaml", "", topicFile.issue)
    const topicSource = topicFile?.source ?? catalog.topics[input.topic]
    if (topicSource === undefined && topicFile === null) issues.add("", "topic", `topic ${input.topic} is not defined`)
    const viLines = structureOf(docs.vi.essential, docs.vi.sections)
    const enLines = new Set(structureOf(docs.en.essential, docs.en.sections))
    viLines
        .filter((line) => !enLines.has(line))
        .forEach((line) => issues.add("en", "", `differs from vi: lacks "${line}"`))
    const vi = roots.vi
    const en = roots.en
    const category = vi?.category ?? "backend"
    const group = groupOf(input.folder, category)
    if (group === null) issues.add("vi.md", "category", `category ${category} has no group`)
    if (issues.list.length > 0 || vi === null || en === null || vi === undefined || en === undefined) {
        return { draft: null, issues: issues.list }
    }
    if (topicSource === undefined || group === null) return { draft: null, issues: issues.list }
    const sourceCode = sourceCodeOf(input.files)
    const bugsCode = sourceCodeOf(input.files, BUGS_FOLDER)
    const content: LessonContent = {
        locales: {
            vi: documentOf(vi, docs.vi.sections, docs.vi.essential),
            en: documentOf(en, docs.en.sections, docs.en.essential),
        },
        workspace: null,
        files: [],
        ...(sourceCode.length === 0 ? {} : { sourceCode }),
        ...(bugsCode.length === 0 ? {} : { bugsCode }),
    }
    return {
        draft: {
            id: input.folder,
            category,
            group,
            topic: input.topic,
            topicSource,
            sourceKey: null,
            difficulty: difficultyOf(vi.difficulty),
            minutesRead: numberOf(vi.minutesRead, 30),
            implementation: "typescript",
            sortIndex: numberOf(vi.sortIndex, 0),
            content,
            sourceHashes: Object.fromEntries(
                [...input.files]
                    .sort((a, b) => a.path.localeCompare(b.path))
                    .map((file): [string, string] => [file.path, file.sha256]),
            ),
            contentHash: contentHashOf(input.files),
        },
        issues: [],
    }
}
