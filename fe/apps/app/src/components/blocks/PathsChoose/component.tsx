import { Alert, AlertDialog, Grid, Page, Stack } from "@starci/grammar/common"
import {
    LearnGlyph,
    OutcomePathCard,
    OutcomePathDialog,
    SlotView,
    type OutcomePathCardLabels,
    type OutcomePathDetailView,
    type OutcomePathDialogLabels,
    type OutcomePathView,
} from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

/** The goal screen as it is drawn, every word resolved. */
export type PathsScreenView = {
    readonly cards: ReadonlyArray<OutcomePathView>
    readonly details: ReadonlyArray<OutcomePathDetailView>
}

/** The fake paths with the geometry of settled ones, drawn as skeletons while the first read runs. */
export const PATHS_PLACEHOLDER: PathsScreenView = {
    cards: [1, 2, 3, 4, 5].map((index) => ({
        id: `placeholder-${index}`,
        kind: "",
        title: "",
        done: "",
        parts: ["", "", ""],
        meta: "",
        isCurrent: false,
    })),
    details: [],
}

/** Intro copy for the goal-selection header. */
export interface PathsIntroLabels {
    readonly title: string
    readonly description: string
}

/** Confirmation dialog copy when switching paths. */
export interface PathsSwitchConfirmLabels {
    readonly title: string
    readonly body: string
    readonly confirm: string
    readonly cancel: string
}

/** The fixed words of the page. */
export type PathsLabels = {
    /** The trail: the menu entry this page stands under, and the page. */
    readonly crumbLearn: string
    readonly trailLabel: string
    readonly pageTitle: string
    readonly empty: string
    readonly emptyText: string
    /** The one way on from a catalog with no path. */
    readonly emptyAction: string
    readonly intro: PathsIntroLabels
    readonly card: OutcomePathCardLabels
    readonly dialog: OutcomePathDialogLabels
    readonly switchConfirm: PathsSwitchConfirmLabels
}

/** Resolved view data for {@link PathsChooseBase}. */
export interface PathsChooseData {
    readonly slot: DataSlot<PathsScreenView>
    readonly placeholder: PathsScreenView
    readonly slotLabels: SlotLabels
    readonly errorText: string
    /** Where the empty catalog leads. */
    readonly homeHref: string
    readonly labels: PathsLabels
    readonly openId: string | undefined
    readonly confirmId: string | undefined
    readonly hasActive: boolean
    readonly isPending: boolean
    readonly status: string
}

/** Actions handled by {@link PathsChooseBase}. */
export interface PathsChooseHandlers {
    readonly retry: () => void
    readonly view: (id: string) => void
    readonly viewClose: () => void
    readonly choose: (id: string) => void
    /** Saves the switch; rejects when it is refused, so the confirmation stays open with the reason. */
    readonly confirm: () => Promise<void>
    readonly cancel: () => void
}

/** Props for {@link PathsChooseBase}. */
export type PathsChooseBaseProps = {
    readonly props: PathsChooseData
    readonly on: PathsChooseHandlers
}

/** True when every card strings the same parts together: the line would not help the learner tell two paths apart. */
const sharesParts = (cards: ReadonlyArray<OutcomePathView>): boolean =>
    cards.length > 1 && cards.every((card) => card.parts.join() === cards[0]?.parts.join())

/** The cards as the grid draws them: the parts line stays only where it differs between paths. */
const cardsOf = (view: PathsScreenView): ReadonlyArray<OutcomePathView> =>
    sharesParts(view.cards) ? view.cards.map((card) => ({ ...card, parts: [] })) : view.cards

/**
 * Draws the goal screen: a short intro, the outcome paths as peer cards, each with the dialog that opens its checks
 * and stages and follows it, and the confirmation before a switch. A refused choice says so where it was pressed.
 */
export const PathsChooseBase = (props: PathsChooseBaseProps) => {
    const { slot, placeholder, slotLabels, labels, openId, confirmId, hasActive, isPending, status } = props.props
    const { isLoading } = slotFrameOf(slot, placeholder)
    const refusal = status === "" ? null : <Alert tone="negative" title={status} />
    return (
        <Page
            header={{
                title: labels.intro.title,
                description: labels.intro.description,
                breadcrumbs: {
                    label: labels.trailLabel,
                    items: [
                        { id: "learn", label: labels.crumbLearn, href: props.props.homeHref },
                        { id: "paths", label: labels.pageTitle },
                    ],
                },
            }}
            isLoading={isLoading}
        >
            <SlotView
                scope="page"
                slot={slot}
                placeholder={placeholder}
                labels={slotLabels}
                errorDescription={props.props.errorText}
                emptyIconSource={LearnGlyph}
                emptyScope="page"
                emptyDescription={labels.emptyText}
                emptyAction={{ label: labels.emptyAction, href: props.props.homeHref }}
                onRetry={props.on.retry}
                render={(view, loading) => (
                    <Stack gap="region">
                        <Grid kind="cards" columns="balanced">
                            {cardsOf(view).map((path) => (
                                <OutcomePathCard
                                    key={path.id}
                                    path={path}
                                    pitch={view.details.find((detail) => detail.id === path.id)?.pitch ?? ""}
                                    labels={labels.card}
                                    isLoading={loading}
                                    onView={props.on.view}
                                />
                            ))}
                        </Grid>
                        <OutcomePathDialog
                            path={view.details.find((detail) => detail.id === openId)}
                            hasActive={hasActive}
                            labels={labels.dialog}
                            isPending={isPending}
                            notice={refusal}
                            onOpenChange={(isOpen) => {
                                if (!isOpen) props.on.viewClose()
                            }}
                            onChoose={props.on.choose}
                        />
                        <AlertDialog
                            isOpen={confirmId !== undefined}
                            onOpenChange={(isOpen) => {
                                if (!isOpen) props.on.cancel()
                            }}
                            title={labels.switchConfirm.title}
                            description={labels.switchConfirm.body}
                            tone="informative"
                            confirmLabel={labels.switchConfirm.confirm}
                            cancelLabel={labels.switchConfirm.cancel}
                            isConfirmPending={isPending}
                            onConfirm={props.on.confirm}
                        >
                            {refusal}
                        </AlertDialog>
                    </Stack>
                )}
            />
        </Page>
    )
}
