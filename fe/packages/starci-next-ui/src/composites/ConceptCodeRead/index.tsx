import { Alert, Button, Dialog, Form, Input, Textarea } from "@starci/grammar/common"
import type { ConceptDraftView } from "../ConceptDrawer/types"

/** The fixed words of the two editors of a concept page. */
export type ConceptCodeReadLabels = {
    readonly close: string
    readonly cancel: string
    readonly pointerTitle: string
    readonly location: string
    readonly locationHint: string
    readonly endpoint: string
    readonly endpointHint: string
    readonly sampleBody: string
    readonly sampleBodyHint: string
    readonly savePointer: string
    readonly savingPointer: string
    readonly explainTitle: string
    readonly explainText: string
    readonly excerpt: string
    readonly explanation: string
    readonly explain: string
    readonly explaining: string
}

type ConceptCodeReadPropsOn = {
    readonly write: (key: keyof ConceptDraftView, value: string) => void
    readonly savePointer: () => void
    readonly explain: () => void
    readonly close: () => void
}

/** The field of the editor the server refused, and why in words. */
export type ConceptFieldProblem = {
    readonly field: keyof ConceptDraftView
    readonly words: string
}

/** What the editors need: the concept they belong to, which one is open, the draft and the commands. */
type ConceptCodeReadProps = {
    readonly conceptId: string
    /** The editor that is open, or null. */
    readonly editor: "pointer" | "explain" | null
    readonly labels: ConceptCodeReadLabels
    readonly draft: ConceptDraftView
    readonly isBusy: boolean
    /** The words of a lasting refusal of a command; empty for none. */
    readonly issueWords: string
    /** The field the server refused in the last send, and why; undefined for none. */
    readonly problem: ConceptFieldProblem | undefined
    readonly on: ConceptCodeReadPropsOn
}

/** What one field of the forms needs. */
type FieldProps = {
    readonly field: keyof ConceptDraftView
    readonly label: string
    /** How to fill the field, said under it: never inside the label. */
    readonly description?: string
    readonly rows?: number
    /** The text is source code or data. */
    readonly isCode?: boolean
    readonly props: ConceptCodeReadProps
}

/** One field of the concept's forms: a line, or a text area when it has rows. */
const Field = (props: FieldProps) => {
    const help = props.description === undefined ? {} : { description: props.description }
    const { problem } = props.props
    const refused = problem?.field === props.field ? { isInvalid: true, errorMessage: problem.words } : {}
    return props.rows === undefined ? (
        <Input
            id={`${props.props.conceptId}-${props.field}`}
            name={props.field}
            label={props.label}
            kind="text"
            value={props.props.draft[props.field]}
            isDisabled={props.props.isBusy}
            onValueChange={(value) => props.props.on.write(props.field, value)}
            {...help}
            {...refused}
        />
    ) : (
        <Textarea
            id={`${props.props.conceptId}-${props.field}`}
            name={props.field}
            label={props.label}
            rows={props.rows}
            value={props.props.draft[props.field]}
            isDisabled={props.props.isBusy}
            isCode={props.isCode === true}
            onValueChange={(value) => props.props.on.write(props.field, value)}
            {...help}
            {...refused}
        />
    )
}

type EditorFooterProps = {
    readonly props: ConceptCodeReadProps
    readonly command: string
    readonly pending: string
    readonly onPress: () => void
}

/** The way out and the one save of an editor, its button naming what it sends. */
const EditorFooter = (props: EditorFooterProps) => (
    <>
        <Button variant="border" onPress={props.props.on.close}>
            {props.props.labels.cancel}
        </Button>
        <Button
            variant="primary"
            isPending={props.props.isBusy}
            isDisabled={props.props.isBusy}
            onPress={props.onPress}
        >
            {props.props.isBusy ? props.pending : props.command}
        </Button>
    </>
)

/** The two editors of a concept: where the code lives, and the excerpt the AI teacher reads. */
export const ConceptCodeRead = (props: ConceptCodeReadProps) => {
    const { labels } = props
    const issue = props.issueWords === "" ? null : <Alert tone="negative" title={props.issueWords} />
    const onOpenChange = (isOpen: boolean): void => {
        if (!isOpen) props.on.close()
    }
    return (
        <>
            <Dialog
                isOpen={props.editor === "pointer"}
                onOpenChange={onOpenChange}
                title={labels.pointerTitle}
                closeLabel={labels.close}
                footer={
                    <EditorFooter
                        props={props}
                        command={labels.savePointer}
                        pending={labels.savingPointer}
                        onPress={props.on.savePointer}
                    />
                }
            >
                <Form label={labels.pointerTitle} onSubmit={() => props.on.savePointer()} isPending={props.isBusy}>
                    <Field field="location" label={labels.location} description={labels.locationHint} props={props} />
                    <Field field="endpoint" label={labels.endpoint} description={labels.endpointHint} props={props} />
                    <Field
                        field="sampleBody"
                        label={labels.sampleBody}
                        description={labels.sampleBodyHint}
                        rows={4}
                        isCode
                        props={props}
                    />
                    {issue}
                </Form>
            </Dialog>
            <Dialog
                isOpen={props.editor === "explain"}
                onOpenChange={onOpenChange}
                title={labels.explainTitle}
                description={labels.explainText}
                closeLabel={labels.close}
                footer={
                    <EditorFooter
                        props={props}
                        command={labels.explain}
                        pending={labels.explaining}
                        onPress={props.on.explain}
                    />
                }
            >
                <Form label={labels.explainTitle} onSubmit={() => props.on.explain()} isPending={props.isBusy}>
                    <Field field="excerpt" label={labels.excerpt} rows={8} isCode props={props} />
                    <Field field="explanation" label={labels.explanation} rows={3} props={props} />
                    {issue}
                </Form>
            </Dialog>
        </>
    )
}
