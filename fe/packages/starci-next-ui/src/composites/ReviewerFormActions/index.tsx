import { Button } from "@starci/grammar/common"

/** What the last reviewer write did, or why it was refused, with its tone. */
export type ReviewerAdminOutcome = { readonly text: string; readonly tone: "affirmative" | "negative" }

/** The words every reviewer form has. */
export type ReviewerFormLabels = {
    readonly title: string
    readonly submit: string
    readonly cancel: string
    readonly closeLabel: string
}

/** Props for {@link ReviewerFormActions}. */
type ReviewerFormActionsProps = {
    /** The id of the form, which the primary submits. */
    readonly formId: string
    readonly labels: ReviewerFormLabels
    readonly isWorking: boolean
    readonly onClose: () => void
}

/** The foot of a reviewer dialog: Cancel, and the one primary that saves its form. */
export const ReviewerFormActions = (props: ReviewerFormActionsProps) => (
    <>
        <Button variant="border" onPress={props.onClose}>
            {props.labels.cancel}
        </Button>
        <Button type="submit" form={props.formId} variant="primary" isPending={props.isWorking}>
            {props.labels.submit}
        </Button>
    </>
)
