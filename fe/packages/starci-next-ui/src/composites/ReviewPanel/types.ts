import type { BadgeTone, InlineStatusState } from "@starci/grammar/common"
import type { ReviewDecisionLabels } from "../ReviewDecisionCard"

/** One graded criterion of an item under review. */
export type ReviewCriterionView = {
    readonly id: string
    readonly criterion: string
    readonly level: string
    readonly tone: BadgeTone
}
/** One piece of evidence of an item under review: its label, and a reference under it only where a reader should see one. */
export type ReviewEvidenceView = { readonly id: string; readonly label: string; readonly ref?: string }
/** One row of an item's audit trail, in words. */
export type ReviewHistoryView = { readonly id: string; readonly text: string; readonly note: string | undefined }
/** The item a signer decides, every word resolved. */
export type ReviewPreviewView = {
    readonly itemId: string
    readonly part: string
    readonly who: string
    /** The state in words; undefined where the page around the item says it already. */
    readonly state: string | undefined
    readonly runState: InlineStatusState | undefined
    /** The CV line in the reader's language. */
    readonly line: string
    /** The same line in the other language: the signer signs both. */
    readonly otherLine: string
    readonly due: string | undefined
    readonly evidence: ReadonlyArray<ReviewEvidenceView>
    readonly criteria: ReadonlyArray<ReviewCriterionView>
    readonly defense: ReadonlyArray<string>
    /** The item waits for a decision: Verify and Return with a note are offered. */
    readonly isOpen: boolean
    /** The teacher may revoke it: it is verified. */
    readonly canRevoke: boolean
    readonly history: ReadonlyArray<ReviewHistoryView>
    /** The evidence kinds in one line. */
    readonly evidenceLine: string
    /** How many criteria are met in full, and which are not. */
    readonly gradeLine: string
    /** The answers the closed rows show. */
    readonly defenseSummary: string
    readonly historySummary: string
}
/** The fixed words of the review panel. */
export type ReviewPanelLabels = ReviewDecisionLabels & {
    readonly previewEmpty: string
    readonly aiLine: string
    readonly evidenceTitle: string
    readonly gradeTitle: string
    readonly defenseTitle: string
    readonly historyTitle: string
    readonly criteriaTitle: string
    readonly detailsLabel: string
}
