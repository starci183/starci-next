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

/** Signed-out notice copy for {@link PathsChooseBase}. */
export interface PathsSignedOutLabels {
    readonly title: string
    readonly body: string
    readonly action: string
}

/** The fixed words of the page. */
export type PathsLabels = {
    readonly empty: string
    /** The one way on from a catalog with no path. */
    readonly emptyAction: string
    readonly intro: PathsIntroLabels
    readonly card: OutcomePathCardLabels
    readonly dialog: OutcomePathDialogLabels
    readonly switchConfirm: PathsSwitchConfirmLabels
    readonly signedOut: PathsSignedOutLabels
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
    readonly signIn: () => void
}

/** Props for {@link PathsChooseBase}. */
export type PathsChooseBaseProps = {
    readonly props: PathsChooseData
    readonly on: PathsChooseHandlers
}

/**
 * Draws the goal screen: a short intro, the outcome paths as peer cards, each with the dialog that opens its done outcome,
 * checks and stages and follows it, and the confirmation before a switch. A refused choice says so where it was pressed.
 */
export const PathsChooseBase = (props: PathsChooseBaseProps) => {
    const { slot, placeholder, slotLabels, labels, openId, confirmId, hasActive, isPending, status } = props.props
    const { isLoading } = slotFrameOf(slot, placeholder)
    const refusal = status === "" ? null : <Alert tone="negative" title={status} />
    return (
        <Page
            header={{ title: labels.intro.title, description: labels.intro.description, breadcrumbs: "root" }}
            isLoading={isLoading}
        >
            <SlotView
                scope="page"
                slot={slot}
                placeholder={placeholder}
                labels={{ ...slotLabels, forbidden: labels.signedOut.title }}
                errorDescription={props.props.errorText}
                forbiddenDescription={labels.signedOut.body}
                forbiddenAction={{ label: labels.signedOut.action, onPress: props.on.signIn }}
                emptyIconSource={LearnGlyph}
                emptyScope="page"
                emptyAction={{ label: labels.emptyAction, href: props.props.homeHref }}
                onRetry={props.on.retry}
                render={(view, loading) => (
                    <Stack gap="region">
                        <Grid kind="cards">
                            {view.cards.map((path) => (
                                <OutcomePathCard
                                    key={path.id}
                                    path={path}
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
