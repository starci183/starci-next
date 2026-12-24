import { Button, Dialog, Input } from "@starci/grammar/common"

/** What the editor of one saved text needs: its words, the field, whether the save runs, and the commands. */
type FieldDialogProps = {
    readonly id: string
    readonly name: string
    readonly title: string
    readonly description: string
    readonly triggerLabel: string
    /** How the row's button is drawn: `primary` when the editor is the page's next step; `border` when left out. */
    readonly triggerVariant?: "border" | "primary"
    readonly cancelLabel: string
    readonly saveLabel: string
    readonly fieldLabel: string
    readonly placeholder?: string
    readonly value: string
    readonly isSaving: boolean
    /** Why the text cannot be saved yet; absent when it can. */
    readonly blockedReason?: string
    /** What is wrong with the text that was sent, said under the field. */
    readonly problem?: string
    readonly onValueChange: (value: string) => void
    readonly onCancel: () => void
    /** Runs each time the editor opens. */
    readonly onOpen?: () => void
    /** Sends the text; false keeps the dialog open, because the text was not taken. */
    readonly onSave: () => boolean
}

/** The editor of one saved text of a settings row: the row's button opens one field whose button saves it. */
export const FieldDialog = (props: FieldDialogProps) => (
    <Dialog
        title={props.title}
        description={props.description}
        closeLabel={props.cancelLabel}
        onOpenChange={(isOpen) => {
            if (isOpen) props.onOpen?.()
        }}
        trigger={
            <Button variant={props.triggerVariant ?? "border"} isPending={props.isSaving}>
                {props.triggerLabel}
            </Button>
        }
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
                    {...(props.blockedReason === undefined
                        ? {}
                        : { isDisabled: true, disabledReason: props.blockedReason })}
                    onPress={() => {
                        if (props.onSave()) close()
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
            {...(props.placeholder === undefined ? {} : { placeholder: props.placeholder })}
        />
    </Dialog>
)
