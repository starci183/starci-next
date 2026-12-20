/** A text with both Vietnamese and English strings. */
export interface CourseLocalizedLabel {
    /** The Vietnamese wording of the label. */
    readonly vi: string
    /** The English wording of the label. */
    readonly en: string
}

/** Excerpt span and code cut from the base rung. */
export interface CourseArchitectureExcerptView {
    /** The first line of the excerpt span in the architecture file. */
    readonly from: number
    /** The last line of the excerpt span in the architecture file. */
    readonly to: number
    /** The code cut from the base rung for that span, or null when there is no code to show. */
    readonly code: string | null
}

/** A line mark in an architecture file view. */
export interface CourseArchitectureMarkView {
    /** The line of the architecture file the mark sits on. */
    readonly line: number
    /** The number of the request that the marked line takes part in. */
    readonly request: number
}

/** How a production repository or reference handles one unhappy case. */
export type CourseProductionShows = "yes" | "engine" | "partial" | "no" | "manual" | "unknown"

/** One case verdict entry for a production repository or reference. */
export interface CourseProductionShowEntry {
    /** The unhappy case this verdict is about. */
    readonly caseId: string
    /** How the production repository or reference handles that case; "unknown" when it is not known. */
    readonly value: CourseProductionShows
}

/** Current text seen by the learner for an audited case. */
export interface CourseAuditCaseNowView {
    /** The scene the learner is in when the case starts. */
    readonly situation: string
    /** The question the learner must answer about the case. */
    readonly question: string
    /** The conditions that make the case happen, shown as a list. */
    readonly conditions: ReadonlyArray<string>
    /** The hints the learner may open for the case, shown in order. */
    readonly hints: ReadonlyArray<string>
}

/** One expected code change in an audited case. */
export interface CourseAuditExpectedChangeView {
    /** The file the expected change edits. */
    readonly file: string
    /** The diff that shows the expected change in that file. */
    readonly diff: string
    /** A plain sentence saying what the change achieves. */
    readonly what: string
}

/** Thinking impact assessment in an audited case. */
export interface CourseAuditThinkingView {
    /** What the learner takes away from the case. */
    readonly learns: string
    /** How the learner's view of the system shifts after the case. */
    readonly shift: string
    /** The interview question the case prepares the learner for. */
    readonly interview: string
    /** What the case changes in a real system if it goes wrong. */
    readonly impact: string
    /** Whether the case is a mechanical fix that needs no judgement. */
    readonly mechanical: boolean
    /** Why the case is or is not mechanical; an empty string when the record gives no reason. */
    readonly mechanicalWhy: string
}

/** An allowed term entry in a course lesson view. */
export interface CourseAllowedTermView {
    /** The concept id this term names in the lesson view. */
    readonly id: string
    /** The learner-facing word for that concept. */
    readonly term: string
}

/** Dimensions of the hidden grading matrix. */
export interface CourseGraderMatrixView {
    /** The step axis values of the grader matrix, in matrix order. */
    readonly steps: ReadonlyArray<string>
    /** The fault axis values of the grader matrix, in matrix order. */
    readonly faults: ReadonlyArray<string>
}

/** File mapping entry for the NestJS framework cut. */
export interface CourseFrameworkMapEntry {
    /** The path the file has in the framework cut. */
    readonly from: string
    /** The path the file takes in the learner's project. */
    readonly to: string
}
