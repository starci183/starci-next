import { Fragment } from "react"
import { CodeBlock, Section, Stack } from "@starci/grammar/common"
import { RichMarkdown } from "../RichMarkdown"

/** One example of a problem. */
export type PracticeExample = { readonly input: string; readonly output: string }

/** The words of the Copy command on a code block. */
export type CodeCopyWords = { readonly copy: string; readonly copied: string; readonly copyError: string }

/** The words of the problem panel, resolved by its block. */
export type PracticeProblemLabels = {
    /** The words of the Copy command on every code block. */
    readonly code: CodeCopyWords
    readonly title: string
    readonly examples: string
    readonly input: string
    readonly output: string
    readonly diagram: string
    readonly diagramError: string
}

/** The statement of one problem, already in words. */
type PracticeProblemPanelProps = {
    readonly markdown: string
    readonly examples: ReadonlyArray<PracticeExample>
    readonly labels: PracticeProblemLabels
    readonly isLoading?: boolean
}

/** The problem panel: the statement from the markdown of the data, then the examples as input and output blocks. It stands on the page, never in a card. */
export const PracticeProblemPanel = (props: PracticeProblemPanelProps) => (
    <Stack gap="section">
        <Section ariaLabel={props.labels.title}>
            <RichMarkdown
                source={props.markdown}
                isLoading={props.isLoading === true}
                labels={{
                    diagram: props.labels.diagram,
                    diagramError: props.labels.diagramError,
                    copy: props.labels.code.copy,
                    copied: props.labels.code.copied,
                    copyError: props.labels.code.copyError,
                }}
            />
        </Section>
        {props.examples.length === 0 ? null : (
            <Section title={props.labels.examples} headingLevel={3} isLoading={props.isLoading === true}>
                <Stack gap="inline">
                    {props.examples.map((example, index) => (
                        <Fragment key={`${example.input}-${example.output}`}>
                            <CodeBlock
                                title={`${props.labels.input} ${String(index + 1)}`}
                                labels={props.labels.code}
                                code={example.input}
                                lineNumbers={false}
                                isLoading={props.isLoading === true}
                            />
                            <CodeBlock
                                title={`${props.labels.output} ${String(index + 1)}`}
                                labels={props.labels.code}
                                code={example.output}
                                lineNumbers={false}
                                isLoading={props.isLoading === true}
                            />
                        </Fragment>
                    ))}
                </Stack>
            </Section>
        )}
    </Stack>
)
