import { Alert, Button, Dialog, Form, Text, Textarea } from "@starci/grammar/common"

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

/** The fixed words of the editor. */
export interface ExperienceLineWords {
    readonly editorTitle: string
    readonly editorClose: string
    readonly returnedNote: string
    readonly editVi: string
    readonly editEn: string
    readonly sendHint: string
    readonly editorCancel: string
}

/** What a reader can do in the editor. */
export interface ExperienceLineActions {
    readonly closeEditor: () => void
    readonly editLine: (itemId: string, locale: "vi" | "en", text: string) => void
    /** Sends the line for review as it stands in the editor. */
    readonly send: (itemId: string) => void
}

/** What the editor of a CV line needs; without a draft it is closed. */
type ExperienceLineEditorProps = {
    readonly draft: ExperienceLineDraft | undefined
    readonly labels: ExperienceLineWords
    readonly on: ExperienceLineActions
}

/** The form the editor's primary submits. */
const FORM_ID = "experience-line-form"

/** The editor of one CV line: two languages, the grade it rests on, what sending does and the send itself. */
export const ExperienceLineEditor = (props: ExperienceLineEditorProps) => {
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
                            {labels.editorCancel}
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
                    onSubmit={() => on.send(draft.itemId)}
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
