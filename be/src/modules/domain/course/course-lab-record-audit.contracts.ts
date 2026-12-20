/** The pages of a lesson an audit judges, in the order the learner meets them. */
export const AUDIT_PAGES = ["intro", "setup", "architecture", "happy", "unhappy", "pattern", "submit"] as const

/** How a reader got through a page or a case. */
export const AUDIT_VERDICTS = ["de", "vap", "mat-dau"] as const

/** What a finding is: `lint` or editor judgement (`bien-tap`). */
export const AUDIT_FINDING_KINDS = ["lint", "bien-tap"] as const

/** Where a finding stands: `open`, `fixed`, or `deferred`. */
export const AUDIT_FINDING_STATUSES = ["open", "fixed", "deferred"] as const

/** How much a case's fix moves the learner's thinking. */
export const AUDIT_IMPACTS = ["high", "medium", "low"] as const

/** Audit case now block. */
export interface CourseLabAuditCaseNow {
    /** Description of the current state of the case as the learner meets it; undefined when not written. */
    readonly situation?: string | undefined
    /** Question the audit asks about the current case; undefined when none is asked. */
    readonly question?: string | undefined
    /** Conditions under which the case applies; undefined when none are listed. */
    readonly conditions?: ReadonlyArray<string> | undefined
    /** Hints the audit gives about the current case; undefined when none are written. */
    readonly hints?: ReadonlyArray<string> | undefined
    readonly [key: string]: unknown
}

/** Audit case expected change entry. */
export interface CourseLabAuditExpected {
    /** File that the expected change touches. */
    readonly file: string
    /** The expected change to the file, written as a diff-style description. */
    readonly diff: string
    /** Plain description of what the change should accomplish. */
    readonly what: string
    readonly [key: string]: unknown
}

/** Audit case thinking block. */
export interface CourseLabAuditThinking {
    /** What the learner should learn from the case. */
    readonly learns: string
    /** How the learner's thinking should shift after the case. */
    readonly shift: string
    /** Interview question or angle the case prepares the learner for. */
    readonly interview: string
    /** How much the case's fix moves the learner's thinking: high, medium or low. */
    readonly impact: (typeof AUDIT_IMPACTS)[number]
    /** True when the case can be answered by applying a fixed rule without judgement. */
    readonly mechanical: boolean
    /** Reason the case is mechanical; undefined when no reason is given. */
    readonly mechanicalWhy?: string | undefined
    readonly [key: string]: unknown
}

/** Audit case entry. */
export interface CourseLabAuditCase {
    /** Identifier of the audited case. */
    readonly id: string
    /** Whether the audited case is a happy path or an unhappy path case. */
    readonly kind: "happy" | "unhappy"
    /** Title of the audited case. */
    readonly title: string
    /** The current state of the case as the audit sees it. */
    readonly now: CourseLabAuditCaseNow
    /** Changes the audit expects the learner to make; undefined when none are expected. */
    readonly expected?: ReadonlyArray<CourseLabAuditExpected> | undefined
    /** The learning reasoning behind the case. */
    readonly thinking: CourseLabAuditThinking
    /** The learner's guess at the outcome, recorded for the audit; undefined when no guess was recorded. */
    readonly guess?: string | undefined
    /** Outcome of the reader's pass through the case, one of the verdict codes. */
    readonly verdict: (typeof AUDIT_VERDICTS)[number]
    /** Free-text note the auditor wrote about the case. */
    readonly note: string
    readonly [key: string]: unknown
}

/** Audit page verdict entry. */
export interface CourseLabAuditPage {
    /** Which page of the lesson this verdict covers. */
    readonly page: (typeof AUDIT_PAGES)[number]
    /** How the reader got through the page. */
    readonly verdict: (typeof AUDIT_VERDICTS)[number]
    /** Free-text note the auditor wrote about the page. */
    readonly note: string
    readonly [key: string]: unknown
}

/** Audit finding entry. */
export interface CourseLabAuditFinding {
    /** Identifier of the finding, unique within the audit. */
    readonly id: string
    /** Page of the lesson where the finding was made. */
    readonly page: (typeof AUDIT_PAGES)[number]
    /** Whether the finding is a lint issue or an editor judgement. */
    readonly kind: (typeof AUDIT_FINDING_KINDS)[number]
    /** Exact text from the page that the finding refers to. */
    readonly quote: string
    /** Reason the quoted text is a problem. */
    readonly why: string
    /** Suggested replacement or change for the quoted text. */
    readonly fix: string
    /** Priority of the finding among the others; undefined when unranked. */
    readonly rank?: number | undefined
    /** Current state of the finding: open, fixed or deferred; undefined when not tracked. */
    readonly status?: (typeof AUDIT_FINDING_STATUSES)[number] | undefined
    readonly [key: string]: unknown
}

/** A parsed audit block. */
export interface CourseLabAudit {
    /** Date or marker of when the audit was run. */
    readonly checked: string
    /** Who the audit imagines reading the lesson. */
    readonly reader: string
    /** Things the reader must already know before the lesson; undefined when none are listed. */
    readonly prerequisites?: ReadonlyArray<string> | undefined
    /** Verdict for each page of the lesson. */
    readonly pages: ReadonlyArray<CourseLabAuditPage>
    /** Issues found on the lesson pages. */
    readonly findings: ReadonlyArray<CourseLabAuditFinding>
    /** Audit of each case in the lesson; undefined when the cases are not audited. */
    readonly cases?: ReadonlyArray<CourseLabAuditCase> | undefined
    readonly [key: string]: unknown
}
