import { Button, Dialog, Form, RadioGroup } from "@starci/grammar/common"

/** One choice of the weekly goal. */
export type HubGoalOption = { readonly id: string; readonly label: string }

/** The state of the goal editor, owned by the connected block. */
export type HubGoalEditorState = {
    readonly isOpen: boolean
    readonly value: string
    readonly isPending: boolean
}

/** The fixed words of the goal editor. */
export type HubGoalEditorLabels = {
    readonly title: string
    readonly close: string
    readonly groupLabel: string
    readonly options: ReadonlyArray<HubGoalOption>
    readonly save: string
    readonly cancel: string
    /** Why the chosen number of days was refused, or empty. */
    readonly problem: string
}

/** The dialog that edits the weekly goal. */
type HubGoalEditorProps = {
    readonly state: HubGoalEditorState
    readonly labels: HubGoalEditorLabels
    readonly onOpenChange: (isOpen: boolean) => void
    readonly onChoose: (value: string) => void
    readonly onSave: () => void
}

/** The form the dialog's primary submits. */
const FORM_ID = "hub-goal-form"

/** The choice of 2 to 7 days, all in view, with save and close; a refused number says why on the choice. */
export const HubGoalEditor = (props: HubGoalEditorProps) => (
    <Dialog
        isOpen={props.state.isOpen}
        onOpenChange={props.onOpenChange}
        title={props.labels.title}
        closeLabel={props.labels.close}
        footer={
            <>
                <Button variant="border" onPress={() => props.onOpenChange(false)}>
                    {props.labels.cancel}
                </Button>
                <Button type="submit" form={FORM_ID} variant="primary" isPending={props.state.isPending}>
                    {props.labels.save}
                </Button>
            </>
        }
    >
        <Form id={FORM_ID} label={props.labels.title} isPending={props.state.isPending} onSubmit={props.onSave}>
            <RadioGroup
                label={props.labels.groupLabel}
                orientation="horizontal"
                options={props.labels.options.map((option) => ({ value: option.id, label: option.label }))}
                value={props.state.value}
                {...(props.labels.problem === "" ? {} : { isInvalid: true, errorMessage: props.labels.problem })}
                onValueChange={props.onChoose}
            />
        </Form>
    </Dialog>
)
