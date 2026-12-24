import type {
    AppointReviewerCardProps,
    AssignItemCardProps,
    ReviewPanelActions,
    ReviewPanelDecision,
    ReviewPanelLabels,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"
import type { ReviewQueueLabels, ReviewQueueScreenView } from "./experience"

/** What the signer does on the queue. */
export type ReviewQueueActions = ReviewPanelActions & {
    readonly retry: () => void
    readonly selectTab: (tab: string) => void
    readonly preview: (itemId: string) => void
    readonly askEndReviewer: (reviewerId: string) => void
}

/** The two ways on from the question before an appointment ends. */
type EndReviewerActions = {
    /** Ends the appointment; settles when the write did. */
    readonly confirm: () => Promise<unknown>
    readonly cancel: () => void
}

/** The question before an appointment ends: who it is about, what follows for them, and the two ways on. */
export type EndReviewerQuestion = {
    readonly title: string
    readonly text: string
    readonly confirm: string
    readonly keep: string
    readonly on: EndReviewerActions
}

/** What the queue page draws. */
export interface ReviewQueueData {
    readonly slot: DataSlot<ReviewQueueScreenView>
    readonly placeholder: ReviewQueueScreenView
    readonly slotLabels: SlotLabels
    readonly exitLabel: string
    readonly exitHref: string
    readonly meta: string | undefined
    readonly labels: ReviewQueueLabels
    readonly panelLabels: ReviewPanelLabels
    readonly tab: string
    readonly isTeacher: boolean
    readonly decision: ReviewPanelDecision
    readonly appoint: AppointReviewerCardProps | undefined
    /** Asked while the teacher is about to end an appointment. */
    readonly ending: EndReviewerQuestion | undefined
    readonly assign: AssignItemCardProps | undefined
}
