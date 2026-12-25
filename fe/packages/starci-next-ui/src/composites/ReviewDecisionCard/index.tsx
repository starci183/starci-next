import { AlertDialog, Button, Cluster, Stack, Text, Textarea } from "@starci/grammar/common"

/** The words of the decision. */
export type ReviewDecisionLabels = {
    readonly noteLabel: string
    readonly notePlaceholder: string
    readonly approve: string
    readonly giveBack: string
    readonly rules: string
    readonly revokeLabel: string
    readonly revoke: string
    /** The question before a revoke: whose line it is and what follows for them. */
    readonly revokeTitle: (who: string) => string
    readonly revokeText: (who: string) => string
    readonly revokeKeep: string
}

/** What the last accepted decision did, with its tone. */
export type ReviewOutcomeView = { readonly text: string; readonly tone: "affirmative" | "cautionary" }
/** What the signer does in the panel. */
export type ReviewPanelActions = {
    readonly editNote: (text: string) => void
    readonly approve: () => void
    readonly giveBack: () => void
    /** Asks before the revoke, once a reason is written; without one the reason field says so. */
    readonly askRevoke: () => void
    readonly cancelRevoke: () => void
    /** Rejects when the revoke is refused, so the question stays. */
    readonly revoke: () => Promise<void>
}

/** The decision state of the panel: the note, whether a write runs and what the last one did. */
export type ReviewPanelDecision = {
    readonly note: string
    /** Why the note cannot be sent as it is, said on its field. */
    readonly noteProblem: string | undefined
    /** The question before a revoke is on screen. */
    readonly isRevokeAsked: boolean
    readonly isWorking: boolean
    readonly outcome: ReviewOutcomeView | undefined
}

/** What a decision part draws: the words, the decision state and the commands. */
type ReviewActionProps = {
    readonly labels: ReviewDecisionLabels
    readonly decision: ReviewPanelDecision
    readonly on: ReviewPanelActions
}

/** Return with a note or Verify, for an item that waits for a decision. */
const DecideAction = (props: ReviewActionProps) => (
    <Stack gap="row">
        <Textarea
            label={props.labels.noteLabel}
            placeholder={props.labels.notePlaceholder}
            errorMessage={props.decision.noteProblem}
            value={props.decision.note}
            rows={3}
            onValueChange={props.on.editNote}
        />
        <Cluster gap="inline" wrap align="center">
            <Button variant="border" isPending={props.decision.isWorking} onPress={props.on.giveBack}>
                {props.labels.giveBack}
            </Button>
            <Button variant="primary" isPending={props.decision.isWorking} onPress={props.on.approve}>
                {props.labels.approve}
            </Button>
        </Cluster>
        <Text role="caption">{props.labels.rules}</Text>
    </Stack>
)

/** What the revoke draws: the decision, and the learner whose line it is. */
interface RevokeActionProps extends ReviewActionProps {
    readonly who: string
}

/** Revoke with its reason, for the teacher on a verified item: the command asks first, since the line leaves the learner's CV at once. */
const RevokeAction = (props: RevokeActionProps) => (
    <Stack gap="row">
        <Textarea
            label={props.labels.revokeLabel}
            errorMessage={props.decision.noteProblem}
            value={props.decision.note}
            rows={3}
            onValueChange={props.on.editNote}
        />
        <Button variant="danger" isPending={props.decision.isWorking} onPress={props.on.askRevoke}>
            {props.labels.revoke}
        </Button>
        <AlertDialog
            title={props.labels.revokeTitle(props.who)}
            description={props.labels.revokeText(props.who)}
            tone="negative"
            confirmLabel={props.labels.revoke}
            cancelLabel={props.labels.revokeKeep}
            isOpen={props.decision.isRevokeAsked}
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.cancelRevoke()
            }}
            onConfirm={props.on.revoke}
            onCancel={props.on.cancelRevoke}
        />
    </Stack>
)

/** Props for {@link ReviewDecisionCard}. */
type ReviewDecisionCardProps = ReviewActionProps & {
    /** The item waits for a decision: Return with a note, or Verify. */
    readonly isOpen: boolean
    /** The teacher may revoke the verified item. */
    readonly canRevoke: boolean
    /** The learner whose line it is. */
    readonly who: string
}

/** The decision of one item under review, drawn in the card of the item: Return with a note or Verify while it waits, Revoke for the teacher once verified. */
export const ReviewDecisionCard = (props: ReviewDecisionCardProps) => (
    <Stack gap="section">
        {props.isOpen ? <DecideAction labels={props.labels} decision={props.decision} on={props.on} /> : null}
        {props.canRevoke ? (
            <RevokeAction labels={props.labels} decision={props.decision} on={props.on} who={props.who} />
        ) : null}
    </Stack>
)
