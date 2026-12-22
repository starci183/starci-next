import { Alert, Button, Dialog, Select, Stack } from "@starci/grammar/common"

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
    /** Why the last save was refused, or empty. */
    readonly status: string
}

/** The dialog that edits the weekly goal. */
type HubGoalEditorProps = {
    readonly state: HubGoalEditorState
    readonly labels: HubGoalEditorLabels
    readonly onOpenChange: (isOpen: boolean) => void
    readonly onChoose: (value: string) => void
    readonly onSave: () => void
}

/** The choices of 2 to 7 days, with save and close; a refused save says why above the field. */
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
                <Button variant="primary" onPress={props.onSave} isPending={props.state.isPending}>
                    {props.labels.save}
                </Button>
            </>
        }
    >
        <Stack gap="row">
            {props.labels.status === "" ? null : <Alert tone="negative" title={props.labels.status} />}
            <Select
                label={props.labels.groupLabel}
                options={props.labels.options}
                value={props.state.value}
                onValueChange={(value) => {
                    if (value !== null) props.onChoose(value)
                }}
            />
        </Stack>
    </Dialog>
)
