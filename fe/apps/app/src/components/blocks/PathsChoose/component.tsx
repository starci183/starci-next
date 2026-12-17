import { AlertDialog, Button, Cluster, Grid, Page, Stack, Text } from "@starci/grammar/common"
import {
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
        pitch: "",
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
    readonly intro: PathsIntroLabels
    readonly stages: ReadonlyArray<string>
    readonly note: string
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
    readonly confirm: () => void
    readonly cancel: () => void
    readonly signIn: () => void
}

/** Props for {@link PathsChooseBase}. */
export type PathsChooseBaseProps = {
    readonly props: PathsChooseData
    readonly on: PathsChooseHandlers
}

/** Props for {@link SignInAction}. */
interface SignInActionProps {
    readonly labels: PathsLabels
    readonly signIn: () => void
}

/** The sign-in command shown to a reader who is not signed in. */
const SignInAction = (props: SignInActionProps) => (
    <Cluster gap="inline" justify="center">
        <Button variant="primary" onPress={props.signIn}>
            {props.labels.signedOut.action}
        </Button>
    </Cluster>
)

/**
 * Draws the goal screen: the intro with the stages every path strings together, the outcome paths as peer cards,
 * each with the dialog that opens its done outcome, checks and stages, and the confirmation before a switch.
 */
export const PathsChooseBase = (props: PathsChooseBaseProps) => {
    const { slot, placeholder, slotLabels, labels, openId, confirmId, hasActive, isPending, status } = props.props
    const { isLoading } = slotFrameOf(slot, placeholder)
    return (
        <Page
            header={{ title: labels.intro.title, description: labels.intro.description, breadcrumbs: "root" }}
            isLoading={isLoading}
        >
            <SlotView
                slot={slot}
                placeholder={placeholder}
                labels={{ ...slotLabels, forbidden: labels.signedOut.title }}
                errorDescription={props.props.errorText}
                forbiddenDescription={labels.signedOut.body}
                forbiddenAction={<SignInAction labels={labels} signIn={props.on.signIn} />}
                onRetry={props.on.retry}
                render={(view, loading) => (
                    <Stack gap="region">
                        <Text tone="muted" isLoading={loading}>
                            {[labels.stages.join(" · "), labels.note].join(" — ")}
                        </Text>
                        {status === "" ? null : (
                            <Text as="p" live="polite">
                                {status}
                            </Text>
                        )}
                        <Grid kind="cards">
                            {view.cards.map((path) => (
                                <OutcomePathCard
                                    key={path.id}
                                    path={path}
                                    hasActive={hasActive}
                                    labels={labels.card}
                                    isPending={isPending}
                                    isLoading={loading}
                                    onView={props.on.view}
                                    onChoose={props.on.choose}
                                />
                            ))}
                        </Grid>
                        <OutcomePathDialog
                            path={view.details.find((detail) => detail.id === openId)}
                            hasActive={hasActive}
                            labels={labels.dialog}
                            isPending={isPending}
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
                        />
                    </Stack>
                )}
            />
        </Page>
    )
}
