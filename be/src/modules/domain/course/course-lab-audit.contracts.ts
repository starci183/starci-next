import type {
    CourseAuditCaseNowView,
    CourseAuditExpectedChangeView,
    CourseAuditThinkingView,
} from "./course-lab-parts.contracts"

/**
 * The read-through audit of the lesson as it is now, as the dev-only Audit tab draws it (owner 2026-11-28): a stored fact of the record,
 * passed as written, never computed. Its strings are plain Vietnamese: the audit is the editors', not the learner's.
 */
export interface CourseAuditView {
    /** The day the audit ran (`2026-11-28`). */
    readonly checked: string
    /** The reader the audit played (e.g. backend dev ~1 year). */
    readonly reader: string
    /** What the reader must know before the lesson; empty when the audit names nothing. */
    readonly prerequisites: ReadonlyArray<string>
    /** One verdict per page the audit read, in the record's order. */
    readonly pages: ReadonlyArray<CourseAuditPageView>
    /** Every finding, in the record's order; the ranked ones (1 to 5) are the top five. */
    readonly findings: ReadonlyArray<CourseAuditFindingView>
    /** Every case of the lab read as it is now, in the record's order; empty when the cases were not read yet. */
    readonly cases: ReadonlyArray<CourseAuditCaseView>
}

/** How the reader got through one page. */
export interface CourseAuditPageView {
    /** The page id (`intro`, `setup`, `architecture`, `happy`, `unhappy`, `pattern`, `submit`). */
    readonly pageId: string
    /** `de` read through, `vap` stumbled, `mat-dau` lost the thread. */
    readonly verdict: string
    /** Why, in one line. */
    readonly note: string
}

/** One finding of the audit: the words of the page it quotes, why they trip the reader, the fix and where it stands. */
export interface CourseAuditFindingView {
    /** Id of the finding, unique within the audit. */
    readonly id: string
    /** The page the quote stands on. */
    readonly pageId: string
    /** `lint` a rule a checker could catch, `bien-tap` an editor's judgement. */
    readonly kind: string
    /** The words of the page the finding quotes, as written. */
    readonly quote: string
    /** Why the quoted words trip the reader. */
    readonly why: string
    /** The change that resolves the finding. */
    readonly fix: string
    /** Its place in the top five (1 first), or null when it is not one of them. */
    readonly rank: number | null
    /** `open`, `fixed` or `deferred`; a record that names none reads `open`. */
    readonly status: string
}

/** One case of the lab as the audit reads it today: its text, the expected changes, what they do to their thinking and the verdict. */
export interface CourseAuditCaseView {
    /** The case id of the lab (`u1`). */
    readonly id: string
    /** `happy` or `unhappy`. */
    readonly kind: string
    /** Short name of the case as the audit reads it, in plain Vietnamese. */
    readonly title: string
    /** The text the learner sees now; a part the case does not have is empty. */
    readonly now: CourseAuditCaseNowView
    /** The changes the reference solution expects for the case to turn green (rung N to N+1); empty for a case the starter passes. */
    readonly expected: ReadonlyArray<CourseAuditExpectedChangeView>
    /** How the case moves the reader's thinking: what it teaches, the shift, the interview angle, the impact and the mechanical part. */
    readonly thinking: CourseAuditThinkingView
    /** What the audit assumed without checking; empty when everything was verified. */
    readonly guess: string
    /** `de`, `vap` or `mat-dau`. */
    readonly verdict: string
    /** The auditor's reason for the verdict, in one line. */
    readonly note: string
}
