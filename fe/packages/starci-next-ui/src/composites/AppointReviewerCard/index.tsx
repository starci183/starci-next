import { Alert, Button, CheckboxGroup, Dialog, Form, NumberField, Textarea } from "@starci/grammar/common"

/** One choice of a reviewer form: an id and its words. */
export type ReviewerChoice = { readonly id: string; readonly label: string }

/** What the last reviewer write did, or why it was refused, with its tone. */
export type ReviewerAdminOutcome = { readonly text: string; readonly tone: "affirmative" | "negative" }

/** The words of the appointment form. */
export type AppointReviewerLabels = {
    readonly title: string
    readonly reviewerLabel: string
    readonly reviewerHint: string
    readonly partsLabel: string
    readonly capacityLabel: string
    readonly submit: string
    readonly cancel: string
}

/** The values of the appointment form. */
export type AppointReviewerValue = {
    readonly reviewerId: string
    readonly parts: ReadonlyArray<string>
    readonly capacity: number
}

type AppointReviewerCardPropsOn = {
        readonly open: () => void
        readonly close: () => void
        readonly changeReviewer: (value: string) => void
        readonly changeParts: (value: ReadonlyArray<string>) => void
        readonly changeCapacity: (value: number) => void
        readonly submit: () => void
    }

/** Props for {@link AppointReviewerCard}. */
export type AppointReviewerCardProps = {
    readonly labels: AppointReviewerLabels
    readonly parts: ReadonlyArray<ReviewerChoice>
    readonly value: AppointReviewerValue
    /** Who the typed id stands for, said under the field before the appointment can be saved. */
    readonly preview: string | undefined
    /** Why the typed id cannot be appointed, said on the field: not whole when the teacher saves, or no account has it. */
    readonly problem: string | undefined
    readonly isWorking: boolean
    readonly isOpen: boolean
    /** False where the empty notice of the list owns the command: only the dialog is drawn. */
    readonly hasTrigger?: boolean
    readonly outcome: ReviewerAdminOutcome | undefined
    readonly on: AppointReviewerCardPropsOn
}

/** The form the dialog's primary submits. */
const FORM_ID = "appoint-reviewer-form"

/** The appointment form, whose one primary saves it. */
const AppointDialog = (props: Omit<AppointReviewerCardProps, "hasTrigger">) => (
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
                <Button
                    type="submit"
                    form={FORM_ID}
                    variant="primary"
                    isPending={props.isWorking}
                >
                    {props.labels.submit}
                </Button>
            </>
        }
    >
        <Form id={FORM_ID} label={props.labels.title} isPending={props.isWorking} onSubmit={props.on.submit}>
            {/* An account id is 36 characters, longer than one line of the field at phone width: two lines show it whole. */}
            <Textarea
                id="appoint-reviewer"
                name="reviewerId"
                label={props.labels.reviewerLabel}
                rows={2}
                description={props.preview ?? props.labels.reviewerHint}
                errorMessage={props.problem}
                value={props.value.reviewerId}
                // an id holds no space or line break, so a pasted one keeps only its characters
                onValueChange={(value) => props.on.changeReviewer(value.replaceAll(/\s/g, ""))}
            />
            <CheckboxGroup
                label={props.labels.partsLabel}
                options={props.parts.map((part) => ({ value: part.id, label: part.label }))}
                value={props.value.parts}
                orientation="horizontal"
                onValueChange={props.on.changeParts}
            />
            <NumberField
                label={props.labels.capacityLabel}
                value={props.value.capacity}
                minValue={1}
                maxValue={500}
                onValueChange={props.on.changeCapacity}
            />
            {props.outcome === undefined ? null : <Alert tone={props.outcome.tone} title={props.outcome.text} />}
        </Form>
    </Dialog>
)

/**
 * The teacher's appointment command on the Reviewers tab: a button that opens the form of the reviewer's account subject, the
 * parts they may sign and how many items they hold at once. Appointing a subject again replaces its scope.
 */
export const AppointReviewerCard = (props: AppointReviewerCardProps) => (
    <>
        {props.hasTrigger === false ? null : (
            <Button variant="primary" onPress={props.on.open}>
                {props.labels.title}
            </Button>
        )}
        <AppointDialog {...props} />
    </>
)
