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
    readonly endReviewer: (reviewerId: string) => void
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
    readonly assign: AssignItemCardProps | undefined
}
