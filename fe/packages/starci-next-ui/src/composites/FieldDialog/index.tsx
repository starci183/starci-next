import { Button, Dialog, Input } from "@starci/grammar/common"

/** The state of an editor whose command stands elsewhere: open or not, and the change of it. */
type FieldDialogOpen = { readonly isOpen: boolean; readonly onOpenChange: (isOpen: boolean) => void }

/** What the editor of one saved text needs: its words, the field, whether the save runs, and the commands. */
type FieldDialogProps = {
    readonly id: string
    readonly name: string
    readonly title: string
    readonly description: string
    /** The words of the button that opens the editor; an editor opened by a command elsewhere has none and takes `open`. */
    readonly triggerLabel?: string
    /** Whether the editor stands open, for one opened by a command elsewhere. */
    readonly open?: FieldDialogOpen
    readonly cancelLabel: string
    readonly saveLabel: string
    readonly fieldLabel: string
    /** How to fill the field, said under it: never inside the label. */
    readonly fieldDescription?: string
    readonly placeholder?: string
    readonly value: string
    readonly isSaving: boolean
    /** What is wrong with the text that was sent, said under the field. */
    readonly problem?: string
    readonly onValueChange: (value: string) => void
    readonly onCancel: () => void
    /** Sends the text; the dialog closes once it answers true. False keeps it open, because the text was not taken. */
    readonly onSave: () => boolean | Promise<boolean>
}

/** The editor of one saved text of a settings row: the row's command opens one field whose button saves it. */
export const FieldDialog = (props: FieldDialogProps) => (
    <Dialog
        title={props.title}
        description={props.description}
        closeLabel={props.cancelLabel}
        {...props.open}
        {...(props.triggerLabel === undefined
            ? {}
            : {
                  trigger: (
                      <Button variant="border" isPending={props.isSaving}>
                          {props.triggerLabel}
                      </Button>
                  ),
              })}
        footer={(close) => (
            <>
                <Button
                    variant="border"
                    onPress={() => {
                        props.onCancel()
                        close()
                    }}
                >
                    {props.cancelLabel}
                </Button>
                <Button
                    variant="primary"
                    isPending={props.isSaving}
                    onPress={() => {
                        void Promise.resolve(props.onSave()).then((isTaken) => {
                            if (isTaken) close()
                        })
                    }}
                >
                    {props.saveLabel}
                </Button>
            </>
        )}
    >
        <Input
            id={props.id}
            name={props.name}
            label={props.fieldLabel}
            kind="text"
            value={props.value}
            isDisabled={props.isSaving}
            onValueChange={props.onValueChange}
            isInvalid={props.problem !== undefined}
            errorMessage={props.problem}
            {...(props.fieldDescription === undefined ? {} : { description: props.fieldDescription })}
            {...(props.placeholder === undefined ? {} : { placeholder: props.placeholder })}
        />
    </Dialog>
)
