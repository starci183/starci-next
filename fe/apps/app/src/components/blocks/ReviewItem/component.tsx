import { Button, Page, Stack } from "@starci/grammar/common"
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
    part: "",
    who: "",
    state: "",
    stateTone: "neutral",
    line: "",
    lineEn: "",
    due: undefined,
    evidence: [],
    criteria: [],
    defense: [],
    isOpen: false,
    canRevoke: false,
    history: [],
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
    readonly meta: string | undefined
    readonly crumbLabel: string
    readonly profileLabel: string
    readonly profileHref: string
    readonly backLabel: string
    readonly backHref: string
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

/**
 * Draws one item under review on /review-queue/{itemId}: the trail through the profile and the queue, the item's name and facts,
 * then the review panel with the item's history, and Revoke for the teacher on a verified item.
 */
export const ReviewItemBase = (props: ReviewItemBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page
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
                ...(props.props.meta === undefined ? {} : { meta: props.props.meta }),
            }}
        >
            <SlotView
                slot={props.props.slot}
                forbiddenAction={
                    <Stack gap="row" align="center">
                        <Button variant="border" href={props.props.exitHref}>
                            {props.props.exitLabel}
                        </Button>
                    </Stack>
                }
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(item) => (
                    <ReviewPanel
                        item={item}
                        labels={props.props.panelLabels}
                        decision={props.props.decision}
                        on={props.on}
                    />
                )}
            />
        </Page>
    )
}
