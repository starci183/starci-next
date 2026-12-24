import { Accordion, Button, Cluster, Section, Stack, Text } from "@starci/grammar/common"
import type { CodeCopyWords } from "../PracticeProblemPanel"
import { RichMarkdown } from "../RichMarkdown"

/** One revealed hint of the ladder. */
export type PracticeHintItem = {
    readonly step: number
    readonly title: string
    readonly markdown: string
}

/** The words of the hint ladder, resolved by its block. */
export type PracticeHintsLabels = {
    readonly title: string
    /** "AI only hints, never writes your code". */
    readonly note: string
    readonly reveal: string
    /** The answer the closed row gives: how many hints are open. */
    readonly summary: string
    readonly step: (step: number) => string
    readonly diagram: string
    readonly diagramError: string
    /** The words of the Copy command on a code block inside a hint. */
    readonly code: CodeCopyWords
}

/** The three-step hint ladder of a problem. */
type PracticeHintsProps = {
    readonly labels: PracticeHintsLabels
    readonly total: number
    readonly revealed: ReadonlyArray<PracticeHintItem>
    readonly isRevealing: boolean
    /** True while the problem has not arrived. */
    readonly isDisabled: boolean
    readonly onReveal: () => void
    readonly isLoading?: boolean
}

/**
 * The hint ladder, folded under the problem: the closed row says how many steps are open. Inside, each opened step carries its
 * text and the next one the command that opens it; the steps after it are only counted.
 */
export const PracticeHints = (props: PracticeHintsProps) => {
    if (props.total === 0) return null
    const markdownLabels = { diagram: props.labels.diagram, diagramError: props.labels.diagramError, ...props.labels.code }
    const hasNext = props.revealed.length < props.total
    return (
        <Section ariaLabel={props.labels.title} isLoading={props.isLoading === true}>
            <Accordion
                label={props.labels.title}
                headingLevel={2}
                items={[
                    {
                        id: "hints",
                        title: props.labels.title,
                        summary: props.labels.summary,
                        content: (
                            <Stack gap="row">
                                <Text tone="muted">{props.labels.note}</Text>
                                {props.revealed.map((hint) => (
                                    <Stack key={hint.step} gap="identity">
                                        <Text>{props.labels.step(hint.step)}</Text>
                                        <RichMarkdown source={hint.markdown} labels={markdownLabels} />
                                    </Stack>
                                ))}
                                {hasNext ? (
                                    <Cluster gap="identity">
                                        <Button
                                            variant="border"
                                            isPending={props.isRevealing}
                                            isDisabled={props.isDisabled || props.isRevealing}
                                            onPress={props.onReveal}
                                        >
                                            {`${props.labels.reveal} ${props.revealed.length + 1}`}
                                        </Button>
                                    </Cluster>
                                ) : null}
                            </Stack>
                        ),
                    },
                ]}
            />
        </Section>
    )
}
