import type { useTranslations } from "next-intl"
import { ApiFailure } from "@/modules/failure"
import { APP_ROUTES, practiceProblemPath } from "@/modules/routes"
import { PRACTICE_LANGUAGES, type PracticeLanguageId, type PracticeProblemView } from "@/modules/types"

/** The words of the catalog screen. */
export type PracticeCatalogLabels = {
    readonly listTitle: string
    readonly listCaption: string
    readonly listLabel: string
    readonly searchLabel: string
    readonly searchPlaceholder: string
    readonly filterLabel: string
    readonly noMatchTitle: string
    readonly clearFilters: string
    readonly readinessTitle: string
    readonly readinessSummary: string
    readonly readinessText: string
    readonly resumeTitle: string
    readonly resumeAction: string
    readonly aboutLabel: string
    readonly gradingTitle: string
    readonly gradingSummary: string
    readonly grading: ReadonlyArray<string>
    readonly firstTitle: string
    readonly firstText: string
    readonly errorTitle: string
    /** Under the empty notice: why the list is empty and what the learner can do meanwhile. */
    readonly emptyText: string
    readonly emptyAction: string
    readonly emptyHref: string
}

type PracticeCatalogHeaderAction2 = { readonly label: string; readonly retry: true }
type PracticeCatalogHeaderAction = { readonly label: string; readonly href: string }

/** The page header: the title, the one line of facts and the one primary command. */
export type PracticeCatalogHeader = {
    readonly title: string
    /** The counts of the catalog; empty while there is nothing to count. */
    readonly meta: string
    readonly action: PracticeCatalogHeaderAction | PracticeCatalogHeaderAction2 | null
}

/** The stable code a door answers when the learner submitted too often. */
const RATE_LIMITED_CODE = "PRACTICE_RATE_LIMITED"

/** True when the refusal says the learner has to wait before the next run or submission. */
export const isPracticeRateLimited = (error: unknown): boolean =>
    error instanceof ApiFailure && error.code === RATE_LIMITED_CODE

/** The name of a language in the editor's select. */
const languageNameOf = (language: PracticeLanguageId): string => {
    switch (language) {
        case "CPP":
            return "C++"
        case "JAVA":
            return "Java"
        case "JAVASCRIPT":
            return "JavaScript"
        case "PYTHON":
            return "Python"
        case "TYPESCRIPT":
            return "TypeScript"
    }
}

type LanguageOptionsItem = { readonly id: string; readonly label: string }

/** The language options of the editor select. */
export const languageOptions = (): ReadonlyArray<LanguageOptionsItem> =>
    PRACTICE_LANGUAGES.map((id) => ({ id, label: languageNameOf(id) }))

/** The language an id names, or undefined for anything else. */
export const languageOf = (id: string | null | undefined): PracticeLanguageId | undefined =>
    PRACTICE_LANGUAGES.find((each) => each === id)

/** A technique tag in words: the camelCase id the data carries ("twoPointers") as a sentence-case label ("Two pointers"). */
export const tagLabelOf = (tag: string): string => {
    const words = tag.replaceAll(/([a-z\d])([A-Z])/g, "$1 $2").toLowerCase()
    return `${words.slice(0, 1).toUpperCase()}${words.slice(1)}`
}

/** The starter code of a problem in a language; empty when the data has none. */
export const starterOf = (problem: PracticeProblemView, language: PracticeLanguageId): string =>
    problem.starterCodes.find((each) => each.language === language)?.content ?? ""

/** Why the last run or submission did not go through; `none` when it did. Only the run limit stays on the page. */
export type PracticeIssue = "none" | "rateLimited" | "other"

/** The issue a failed call is shown as; the stable code decides, never the status. */
export const issueOf = (error: unknown): PracticeIssue => (isPracticeRateLimited(error) ? "rateLimited" : "other")

/** Returns the list when loaded, or an empty list while loading. */
export const listOf = <T>(items: ReadonlyArray<T> | undefined): ReadonlyArray<T> => items ?? []

/** Strips a single leading `# heading` line without regex backtracking. */
export const stripLeadingHeading = (markdown: string): string => {
    if (!markdown.startsWith("#")) return markdown
    const second = markdown[1]
    if (second !== " " && second !== "\t") return markdown
    const nl = markdown.indexOf("\n")
    return nl < 0 ? "" : markdown.slice(nl + 1).replace(/^\n+/, "")
}

type CatalogTranslator = ReturnType<typeof useTranslations<"app.practice.catalog">>

/** Resolves all translated labels for the practice catalog screen. */
export const practiceCatalogLabelsOf = (t: CatalogTranslator): PracticeCatalogLabels => ({
    listTitle: t("listTitle"),
    listCaption: t("listCaption"),
    listLabel: t("listLabel"),
    searchLabel: t("searchLabel"),
    searchPlaceholder: t("searchPlaceholder"),
    filterLabel: t("filterLabel"),
    noMatchTitle: t("noMatchTitle"),
    clearFilters: t("clearFilters"),
    readinessTitle: t("readinessTitle"),
    readinessSummary: t("readinessSummary"),
    readinessText: t("readinessText"),
    resumeTitle: t("resumeTitle"),
    resumeAction: t("resumeAction"),
    aboutLabel: t("aboutLabel"),
    gradingTitle: t("gradingTitle"),
    gradingSummary: t("gradingSummary"),
    grading: [t("grading.judge"), t("grading.hints"), t("grading.free")],
    firstTitle: t("firstTitle"),
    firstText: t("firstText"),
    errorTitle: t("errorTitle"),
    emptyText: t("emptyText"),
    emptyAction: t("emptyAction"),
    emptyHref: APP_ROUTES.essentials,
})

type PracticeCatalogTarget = { readonly patternTitle: string; readonly title: string; readonly slug: string }

/** Inputs required to construct the practice catalog page header. */
export type PracticeCatalogHeaderInput = {
    readonly t: CatalogTranslator
    readonly retryLabel: string
    readonly isFailed: boolean
    readonly hasData: boolean
    readonly patternCount: number
    readonly total: number
    readonly accepted: number
    readonly target: PracticeCatalogTarget | null
    /** True while an unfinished problem stands on the page: the header command then names its own problem. */
    readonly hasResume: boolean
}

/** Builds the practice catalog page header and primary action. */
export const practiceCatalogHeaderOf = (input: PracticeCatalogHeaderInput): PracticeCatalogHeader => {
    const { t, retryLabel, isFailed, hasData, patternCount, total, accepted, target, hasResume } = input
    const meta =
        accepted === 0
            ? t("metaFirst", { patterns: patternCount, problems: total })
            : t("meta", { patterns: patternCount, problems: total, accepted })
    if (isFailed) return { title: t("pageTitle"), meta: "", action: { label: retryLabel, retry: true } }
    if (!hasData || patternCount === 0) return { title: t("pageTitle"), meta: "", action: null }
    if (target === null) return { title: t("pageTitle"), meta, action: null }
    const startLabel = accepted === 0 ? t("start", { pattern: target.patternTitle }) : t("continue")
    return {
        title: t("pageTitle"),
        meta,
        action: {
            label: hasResume ? t("continueNamed", { title: target.title }) : startLabel,
            href: practiceProblemPath(target.slug),
        },
    }
}

/** The words of the Copy command on a code block of the solve page. */
export type CodeCopyWords = { readonly copy: string; readonly copied: string; readonly copyError: string }

/** Reads the Copy words from the namespace of the solve page. */
export const codeCopyWordsOf = (t: (key: "copy" | "copied" | "copyError") => string): CodeCopyWords => ({
    copy: t("copy"),
    copied: t("copied"),
    copyError: t("copyError"),
})
