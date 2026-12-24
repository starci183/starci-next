import { Alert, Button, Dialog, Form, Select, Stack } from "@starci/grammar/common"
import type { ReviewerChoice } from "../AppointReviewerCard"
import { ReviewerFormActions, type ReviewerAdminOutcome, type ReviewerFormLabels } from "../ReviewerFormActions"

/** The words of the reassign form. */
export type AssignItemLabels = ReviewerFormLabels & {
    readonly reviewerLabel: string
    readonly hint: string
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

/** The form the dialog's primary submits. */
const FORM_ID = "assign-item-form"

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
            closeLabel={props.labels.closeLabel}
            isOpen={props.isOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.close()
            }}
            footer={
                <ReviewerFormActions
                    formId={FORM_ID}
                    labels={props.labels}
                    isWorking={props.isWorking}
                    onClose={props.on.close}
                />
            }
        >
            <Form id={FORM_ID} label={props.labels.title} isPending={props.isWorking} onSubmit={props.on.submit}>
                <Select
                    label={props.labels.reviewerLabel}
                    description={props.labels.hint}
                    options={props.choices}
                    value={props.selected}
                    isLoading={props.isLoading}
                    onValueChange={(id) => props.on.select(id ?? "")}
                />
                {props.outcome === undefined ? null : <Alert tone={props.outcome.tone} title={props.outcome.text} />}
            </Form>
        </Dialog>
    </Stack>
)
