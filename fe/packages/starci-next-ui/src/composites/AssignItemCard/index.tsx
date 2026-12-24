import { Alert, Button, Dialog, Select, Stack, Text } from "@starci/grammar/common"
import type { ReviewerAdminOutcome, ReviewerChoice } from "../AppointReviewerCard"

/** The words of the reassign form. */
export type AssignItemLabels = {
    readonly title: string
    readonly reviewerLabel: string
    readonly hint: string
    readonly submit: string
    readonly cancel: string
}

type AssignItemCardPropsOn = {
    readonly open: () => void
    readonly close: () => void
    readonly select: (id: string) => void
    readonly submit: () => void
}

/** Props for {@link AssignItemCard}. */
export type AssignItemCardProps = {
    readonly labels: AssignItemLabels
    /** The teacher's queue first, then every active reviewer. */
    readonly choices: ReadonlyArray<ReviewerChoice>
    readonly selected: string
    /** The reviewers are still being read: the choices are not settled yet. */
    readonly isLoading: boolean
    readonly isWorking: boolean
    readonly isOpen: boolean
    readonly outcome: ReviewerAdminOutcome | undefined
    readonly on: AssignItemCardPropsOn
}

/** The teacher's reassign command under a pending item: a button that opens the choice of the teacher's queue or one active reviewer. */
export const AssignItemCard = (props: AssignItemCardProps) => (
    <Stack gap="inline" align="start">
        <Button variant="border" onPress={props.on.open}>
            {props.labels.title}
        </Button>
        {props.isOpen || props.outcome === undefined ? null : (
            <Alert tone={props.outcome.tone} title={props.outcome.text} />
        )}
        <Dialog
            title={props.labels.title}
            isOpen={props.isOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.close()
            }}
            footer={
                <>
                    <Button variant="border" onPress={props.on.close}>
                        {props.labels.cancel}
                    </Button>
                    <Button variant="primary" isPending={props.isWorking} onPress={props.on.submit}>
                        {props.labels.submit}
                    </Button>
                </>
            }
        >
            <Stack gap="row">
                <Select
                    label={props.labels.reviewerLabel}
                    options={props.choices}
                    value={props.selected}
                    isLoading={props.isLoading}
                    onValueChange={(id) => props.on.select(id ?? "")}
                />
                <Text role="caption">{props.labels.hint}</Text>
                {props.outcome === undefined ? null : <Alert tone={props.outcome.tone} title={props.outcome.text} />}
            </Stack>
        </Dialog>
    </Stack>
)
