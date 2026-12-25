import { EmptyNotice, Page } from "@starci/grammar/common"
import { ReviewPanel, SlotView, type ReviewPanelActions, type ReviewPanelDecision } from "@starci-next/ui"
import {
    slotFrameOf,
    type DataSlot,
    type ReviewPanelLabels,
    type ReviewPreviewView,
    type SlotLabels,
} from "@/modules/types"

/** The item SlotView hands the render while the first read loads. */
export const REVIEW_ITEM_PLACEHOLDER: ReviewPreviewView = {
    itemId: "placeholder",
    part: "xxxxxx",
    who: "xxxxxx",
    state: "xxxxxx",
    runState: undefined,
    line: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    otherLine: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
    due: undefined,
    evidence: [{ id: "placeholder", label: "xxxxxx" }],
    criteria: [{ id: "placeholder", criterion: "xxxxxx", level: "xxxxxx", tone: "neutral" }],
    defense: ["xxxxxx"],
    isOpen: true,
    canRevoke: false,
    history: [{ id: "placeholder", text: "xxxxxx", note: undefined }],
    evidenceLine: "xxxxxxxxxxxx",
    gradeLine: "xxxxxxxxxxxx",
    defenseSummary: "",
    historySummary: "",
}

interface ReviewItemData {
    readonly slot: DataSlot<ReviewPreviewView>
    readonly placeholder: ReviewPreviewView
    readonly slotLabels: SlotLabels
    readonly exitLabel: string
    readonly exitHref: string
    readonly panelLabels: ReviewPanelLabels
    readonly title: string
    readonly crumb: string
    readonly crumbLabel: string
    readonly profileLabel: string
    readonly profileHref: string
    readonly backLabel: string
    readonly backHref: string
    readonly missingTitle: string
    readonly missingBack: string
    readonly decision: ReviewPanelDecision
}

interface ReviewItemHandlers extends ReviewPanelActions {
    readonly retry: () => void
}

/** Props for {@link ReviewItemBase}. */
export interface ReviewItemBaseProps {
    readonly props: ReviewItemData
    readonly on: ReviewItemHandlers
}

/** The body: an item that is gone or closed to the reader says so with its way out, else the panel of the read. */
const bodyOf = ({ props, on }: ReviewItemBaseProps) => {
    if ("isError" in props.slot && props.slot.reason === "missing") {
        return (
            <EmptyNotice
                scope="page"
                isError
                reason="missing"
                message={props.missingTitle}
                actionLabel={props.missingBack}
                actionHref={props.backHref}
                actionEndArrow
            />
        )
    }
    if ("isForbidden" in props.slot) {
        return (
            <EmptyNotice
                scope="page"
                isError
                reason="forbidden"
                message={props.slotLabels.forbidden}
                actionLabel={props.exitLabel}
                actionHref={props.exitHref}
                actionEndArrow
            />
        )
    }
    return (
        <SlotView
            slot={props.slot}
            placeholder={props.placeholder}
            labels={props.slotLabels}
            onRetry={on.retry}
            render={(item, loading) => (
                <ReviewPanel
                    isLoading={loading}
                    item={item}
                    labels={props.panelLabels}
                    decision={props.decision}
                    on={on}
                />
            )}
        />
    )
}

/**
 * Draws one item under review on /review-queue/{itemId}: the trail through the profile and the queue, the item's name,
 * then the review panel with the item's history, and Revoke for the teacher on a verified item.
 */
export const ReviewItemBase = (props: ReviewItemBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page
            measure="reading"
            isLoading={isLoading}
            header={{
                title: props.props.title,
                titleScale: "standard",
                breadcrumbs: {
                    label: props.props.crumbLabel,
                    items: [
                        { id: "profile", label: props.props.profileLabel, href: props.props.profileHref },
                        { id: "queue", label: props.props.backLabel, href: props.props.backHref },
                        { id: "item", label: props.props.crumb },
                    ],
                },
            }}
        >
            {bodyOf(props)}
        </Page>
    )
}
