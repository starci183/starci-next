import { createHash } from "node:crypto"
import { builder } from "@starci/jest-preset"
import type { EntityManager } from "typeorm"
import {
    practiceEntities,
    type PracticeContent,
    type PracticeDifficulty,
    type PracticeLanguage,
    type PracticeSourceFile,
} from "@modules/domain/practice"

import { entityOf } from "./lesson.builder"

const PracticeProblemVersionEntity = entityOf(practiceEntities, "PracticeProblemVersionEntity")

/** The marker line of the separator field format. */
const MARK = "<!-- @starci/seperator -->"

/** A learner nobody else uses. */
export const PRACTICE_LEARNER = "30000000-0000-4000-8000-000000000001"

/** A text that appears only in the hidden parts of the demo problem, so a spec can prove a read never leaks it. */
export const PRACTICE_HIDDEN_MARK = "HIDDEN-ONLY-TEXT"

/** The languages of the starter codes and solutions. */
export const LANGUAGES: ReadonlyArray<PracticeLanguage> = ["python", "javascript", "typescript", "java", "cpp"]

/** One input/output case of a demo problem file. */
export interface ProblemCasePair {
    readonly input: string
    readonly output: string
}

/** The fields of one demo problem file. */
export interface ProblemFileOptions {
    readonly pattern: string
    readonly difficulty: string
    readonly orderIndex: string
    readonly timeLimitMs: string
    readonly omit: ReadonlyArray<string>
    readonly hintTitles: ReadonlyArray<string>
    readonly languages: ReadonlyArray<string>
    readonly explained: boolean
    readonly examples: ReadonlyArray<ProblemCasePair>
    readonly tests: ReadonlyArray<ProblemCasePair>
}

const fileOptions = builder<ProblemFileOptions>({
    pattern: "arrays",
    difficulty: "medium",
    orderIndex: "0",
    timeLimitMs: "2000",
    omit: [],
    hintTitles: ["Analysis", "Approach", "Related"],
    languages: LANGUAGES,
    explained: false,
    examples: [{ input: "1 2", output: "3" }],
    tests: [
        { input: `1 1 ${PRACTICE_HIDDEN_MARK}`, output: "2" },
        { input: "2 2", output: "4" },
    ],
})

const code = (language: string, kind: string): string =>
    `# ${kind}-${language}\nprint(sum(map(int, input().split()[:2])))`

const codeBlocks = (name: string, languages: ReadonlyArray<string>, kind: string): string =>
    `# ${name}\n${languages
        .map(
            (language, index) =>
                `## ${index}\n### lang\n${language}\n### content\n${MARK}\n${code(language, kind)}\n${MARK}\n`,
        )
        .join("")}`

const caseBlocks = (name: string, cases: ReadonlyArray<ProblemCasePair>): string =>
    `# ${name}\n${cases
        .map(
            (test, index) =>
                `## ${index}\n### input\n${MARK}\n${test.input}\n${MARK}\n### output\n${MARK}\n${test.output}\n${MARK}\n`,
        )
        .join("")}`

/** The text of one problem file in the teacher's format; only the English file carries the numbers, codes and cases. */
export const problemFileText = (locale: "en" | "vi", overrides: Partial<ProblemFileOptions> = {}): string => {
    const options = fileOptions(overrides)
    const hint = options.hintTitles
        .map((title, index) => `:::muted\n${title}\n:::\n${locale} hint ${index + 1} prose`)
        .join("\n\n")
    const sections: Array<[string, string]> = [
        ["title", `${locale} Sum Two\n`],
        ["difficulty", `${options.difficulty}\n`],
        ["domain", `${options.pattern}\n`],
        ["orderIndex", `${options.orderIndex}\n`],
        ["tags", "## 0\narrays\n## 1\nmath\n"],
        ["timeLimitMs", `${options.timeLimitMs}\n`],
        ["memoryLimitKb", "262144\n"],
        ["statement", `${MARK}\n# ${locale} statement\n\nAdd two numbers.\n${MARK}\n`],
        ["starterCodes", codeBlocks("starterCodes", options.languages, "starter").replace(/^# starterCodes\n/u, "")],
        [
            "solutions",
            codeBlocks("solutions", options.languages, `${PRACTICE_HIDDEN_MARK}-solution`).replace(
                /^# solutions\n/u,
                "",
            ),
        ],
        ["example", caseBlocks("example", options.examples).replace(/^# example\n/u, "")],
        ["testcases", caseBlocks("testcases", options.tests).replace(/^# testcases\n/u, "")],
        ["hint", `${MARK}\n${hint}\n${MARK}\n`],
        ["solution", options.explained ? `${MARK}\n${locale} explanation\n${MARK}\n` : ""],
    ]
    const keep = (name: string): boolean => !options.omit.includes(name) && (name !== "solution" || options.explained)
    const englishOnly = new Set([
        "orderIndex",
        "tags",
        "timeLimitMs",
        "memoryLimitKb",
        "starterCodes",
        "solutions",
        "example",
        "testcases",
    ])
    return sections
        .filter(([name]) => keep(name) && (locale === "en" || !englishOnly.has(name)))
        .map(([name, body]) => `# ${name}\n${body}`)
        .join("")
}

/** A source file with the hash of its text. */
export const practiceSourceFileOf = (path: string, text: string): PracticeSourceFile => ({
    path,
    text,
    sha256: createHash("sha256").update(text).digest("hex"),
})

/** The two files of a valid demo problem folder. */
export const practiceFilesOf = (overrides: Partial<ProblemFileOptions> = {}): ReadonlyArray<PracticeSourceFile> => [
    practiceSourceFileOf("en.md", problemFileText("en", overrides)),
    practiceSourceFileOf("vi.md", problemFileText("vi", overrides)),
]

/** The public content of a demo problem version as the importer stores it. */
export const practiceContentOf = (slug: string): PracticeContent => ({
    vi: {
        title: `vi ${slug}`,
        statement: `vi statement ${slug}`,
        hints: [1, 2, 3].map((step) => ({ step, title: `vi title ${step}`, markdown: `vi hint ${step}` })),
    },
    en: {
        title: `en ${slug}`,
        statement: `en statement ${slug}`,
        hints: [1, 2, 3].map((step) => ({ step, title: `en title ${step}`, markdown: `en hint ${step}` })),
    },
})

/** One problem version to store for a world spec. */
export interface StoredProblem {
    readonly slug: string
    readonly pattern: string
    readonly order: number
    readonly difficulty?: PracticeDifficulty
}

/** Stores the demo problems for a world spec: the example is "1 2" -> "3", the hidden tests and solutions hold the secret. */
export const persistPracticeProblems = async (
    manager: EntityManager | undefined,
    problems: ReadonlyArray<StoredProblem>,
): Promise<void> => {
    if (manager === undefined || problems.length === 0) return
    const rows = problems.map((problem) => {
        const content = practiceContentOf(problem.slug)
        return {
            problemId: problem.slug,
            version: "spec-1",
            contentHash: `hash-${problem.slug}`,
            status: "published",
            patternId: problem.pattern,
            orderIndex: problem.order,
            difficulty: problem.difficulty ?? "easy",
            tags: ["spec"],
            timeLimitMs: 2000,
            memoryLimitKb: 262_144,
            titles: { vi: content.vi.title, en: content.en.title },
            content,
            starterCodes: Object.fromEntries(LANGUAGES.map((language) => [language, `# starter ${language}`])),
            examples: [{ input: "1 2", output: "3" }],
            tests: [
                { input: `1 1 ${PRACTICE_HIDDEN_MARK}`, output: "2" },
                { input: "2 2", output: "4" },
            ],
            solutions: Object.fromEntries(
                LANGUAGES.map((language) => [language, `# ${PRACTICE_HIDDEN_MARK} solution`]),
            ),
            explanations: {},
            sourceHashes: {},
            importedAt: new Date("2026-01-01T00:00:00.000Z"),
        }
    })
    await manager
        .createQueryBuilder(PracticeProblemVersionEntity, "practice_problem_versions")
        .insert()
        .into(PracticeProblemVersionEntity)
        .values(rows)
        .execute()
}

/** The introduction of the demo pattern in both locales. */
const INTRO_TEXTS: Readonly<Record<"en" | "vi", string>> = { en: "en intro\n", vi: "vi intro\n" }

/** The introduction files of a demo pattern folder; a locale left out has no file. */
export const practiceIntroFilesOf = (
    texts: Readonly<Partial<Record<"en" | "vi", string>>> = INTRO_TEXTS,
): ReadonlyArray<PracticeSourceFile> =>
    Object.entries(texts).map(([locale, text]) => practiceSourceFileOf(`intro.${locale}.md`, text))
