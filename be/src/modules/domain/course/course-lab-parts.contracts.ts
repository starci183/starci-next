/** A text with both Vietnamese and English strings. */
export interface CourseLocalizedLabel {
    readonly vi: string
    readonly en: string
}

/** Excerpt span and code cut from the base rung. */
export interface CourseArchitectureExcerptView {
    readonly from: number
    readonly to: number
    readonly code: string | null
}

/** A line mark in an architecture file view. */
export interface CourseArchitectureMarkView {
    readonly line: number
    readonly request: number
}

/** How a production repository or reference handles one unhappy case. */
export type CourseProductionShows = "yes" | "engine" | "partial" | "no" | "manual" | "unknown"

/** One case verdict entry for a production repository or reference. */
export interface CourseProductionShowEntry {
    readonly caseId: string
    readonly value: CourseProductionShows
}

/** Current text seen by the learner for an audited case. */
export interface CourseAuditCaseNowView {
    readonly situation: string
    readonly question: string
    readonly conditions: ReadonlyArray<string>
    readonly hints: ReadonlyArray<string>
}

/** One expected code change in an audited case. */
export interface CourseAuditExpectedChangeView {
    readonly file: string
    readonly diff: string
    readonly what: string
}

/** Thinking impact assessment in an audited case. */
export interface CourseAuditThinkingView {
    readonly learns: string
    readonly shift: string
    readonly interview: string
    readonly impact: string
    readonly mechanical: boolean
    readonly mechanicalWhy: string
}

/** An allowed term entry in a course lesson view. */
export interface CourseAllowedTermView {
    readonly id: string
    readonly term: string
}

/** Dimensions of the hidden grading matrix. */
export interface CourseGraderMatrixView {
    readonly steps: ReadonlyArray<string>
    readonly faults: ReadonlyArray<string>
}

/** File mapping entry for the NestJS framework cut. */
export interface CourseFrameworkMapEntry {
    readonly from: string
    readonly to: string
}
