import { Alert, AlertDialog, Button, Dialog, Form, Text, Textarea } from "@starci/grammar/common"

/** The CV line open in the editor: its two languages and what its send button says. */
export interface ExperienceLineDraft {
    readonly itemId: string
    /** Where the line comes from and what the grade said, in one line. */
    readonly summary: string
    readonly returnNote: string | undefined
    readonly vi: string
    readonly en: string
    readonly sendLabel: string
    readonly isBusy: boolean
}

/** The fixed words of the editor and of the question asked before a line is sent. */
export interface ExperienceLineWords {
    readonly editorTitle: string
    readonly editorClose: string
    readonly returnedNote: string
    readonly editVi: string
    readonly editEn: string
    readonly sendHint: string
    readonly confirmTitle: string
    readonly confirmText: string
    readonly confirmAction: string
    readonly confirmCancel: string
}

/** What a reader can do in the two dialogs. */
export interface ExperienceLineActions {
    readonly closeEditor: () => void
    readonly editLine: (itemId: string, locale: "vi" | "en", text: string) => void
    readonly askSend: (itemId: string) => void
    readonly cancelSend: () => void
    readonly confirmSend: () => void
}

/** What the two dialogs of a CV line need. */
type ExperienceLineDialogsProps = {
    readonly draft: ExperienceLineDraft | undefined
    readonly labels: ExperienceLineWords
    readonly on: ExperienceLineActions
    /** The line the confirmation is about to send. */
    readonly confirmLine: string | undefined
    readonly isConfirmOpen: boolean
}

/** The form the editor's primary submits. */
const FORM_ID = "experience-line-form"

/** The editor of one CV line: two languages, the grade it rests on and the send. */
const LineEditor = (props: Pick<ExperienceLineDialogsProps, "draft" | "labels" | "on">) => {
    const { draft, labels, on } = props
    return (
        <Dialog
            isOpen={draft !== undefined}
            onOpenChange={(isOpen) => {
                if (!isOpen) on.closeEditor()
            }}
            title={labels.editorTitle}
            {...(draft === undefined ? {} : { description: draft.summary })}
            closeLabel={labels.editorClose}
            footer={
                draft === undefined ? undefined : (
                    <>
                        <Button variant="border" onPress={on.closeEditor}>
                            {labels.confirmCancel}
                        </Button>
                        <Button type="submit" form={FORM_ID} variant="primary" isPending={draft.isBusy}>
                            {draft.sendLabel}
                        </Button>
                    </>
                )
            }
        >
            {draft === undefined ? null : (
                <Form
                    id={FORM_ID}
                    label={labels.editorTitle}
                    isPending={draft.isBusy}
                    onSubmit={() => on.askSend(draft.itemId)}
                >
                    {draft.returnNote === undefined ? null : (
                        <Alert tone="cautionary" title={labels.returnedNote} description={draft.returnNote} />
                    )}
                    <Textarea
                        label={labels.editVi}
                        value={draft.vi}
                        rows={4}
                        onValueChange={(text) => on.editLine(draft.itemId, "vi", text)}
                    />
                    <Textarea
                        label={labels.editEn}
                        value={draft.en}
                        rows={4}
                        onValueChange={(text) => on.editLine(draft.itemId, "en", text)}
                    />
                    <Text tone="muted">{labels.sendHint}</Text>
                </Form>
            )}
        </Dialog>
    )
}

/** The two dialogs of a CV line: its editor, and the question asked before it is sent for review. */
export const ExperienceLineDialogs = (props: ExperienceLineDialogsProps) => {
    const { labels, on } = props
    return (
        <>
            <LineEditor draft={props.draft} labels={labels} on={on} />
            <AlertDialog
                title={labels.confirmTitle}
                description={`${labels.confirmText} "${props.confirmLine ?? ""}"`}
                tone="cautionary"
                confirmLabel={labels.confirmAction}
                cancelLabel={labels.confirmCancel}
                isOpen={props.isConfirmOpen}
                onOpenChange={(isOpen) => {
                    if (!isOpen) on.cancelSend()
                }}
                onConfirm={on.confirmSend}
                onCancel={on.cancelSend}
            />
        </>
    )
}
