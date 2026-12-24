import { Code, CodeBlock, IconTile, Section, Stack, Text } from "@starci/grammar/common"
import { MermaidDiagram } from "@starci/grammar/core/ext/graph"
import { useCodeTokens } from "@starci/grammar/core/ext/markdown/react"
import { ITEM_TILE, situationGlyphOf } from "../../leaves/Icon"
import { ItemLines } from "../ItemLines"
import { NarrationText, narrationTermsOf } from "../Narration"
import type {
    CourseArchitectureFileView,
    CourseArchitectureLabels,
    CourseArchitectureSegment,
    CourseArchitectureSituationView,
    CourseArchitectureView,
} from "./types"

export type {
    CourseArchitectureFileView,
    CourseArchitectureLabels,
    CourseArchitectureRequestRowView,
    CourseArchitectureSegment,
    CourseArchitectureSituationView,
    CourseArchitectureStepView,
    CourseArchitectureView,
} from "./types"

type CourseArchitectureProps = {
    readonly view: CourseArchitectureView
    readonly labels: CourseArchitectureLabels
    readonly isLoading?: boolean
}

type SentenceProps = { readonly segments: ReadonlyArray<CourseArchitectureSegment> }

const Sentence = (props: SentenceProps) => (
    <Text as="p">
        {props.segments.map((segment) =>
            segment.isCode ? (
                <Code key={`c:${segment.text}`}>{segment.text}</Code>
            ) : (
                <span key={`t:${segment.text}`}>{segment.text}</span>
            ),
        )}
    </Text>
)

type FileCardProps = {
    readonly file: CourseArchitectureFileView
    readonly labels: CourseArchitectureLabels
    readonly isLoading: boolean
}

const FileCard = (props: FileCardProps) => {
    const { file } = props
    const tokens = useCodeTokens(file.code, file.language === "" ? undefined : file.language)
    if (file.code === "") return null
    return (
        <CodeBlock
            code={file.code}
            {...(tokens === undefined ? {} : { tokens })}
            path={file.path}
            language={file.language}
            start={file.start}
            highlightLines={file.marked}
            labels={{ copy: props.labels.codeCopy, copied: props.labels.codeCopied, copyError: props.labels.codeCopyFailed }}
            note={file.note === "" ? undefined : file.note}
            isLoading={props.isLoading}
        />
    )
}

type SituationListProps = {
    readonly title: string
    readonly rows: ReadonlyArray<CourseArchitectureSituationView>
    readonly isLoading: boolean
}

const SituationList = (props: SituationListProps) =>
    props.rows.length === 0 && !props.isLoading ? null : (
        <Section sublabel={props.title} isLoading={props.isLoading}>
            <ItemLines
                lines={props.rows.map((each) => ({
                    id: each.id,
                    mark: <IconTile source={situationGlyphOf(each.icon)} tone="neutral" {...ITEM_TILE} />,
                    title: each.title,
                    description: <NarrationText text={each.situation} terms={[]} />,
                }))}
            />
        </Section>
    )

type CodeSectionProps = {
    readonly view: CourseArchitectureView
    readonly labels: CourseArchitectureLabels
    readonly isLoading: boolean
}

const CodeSection = ({ view, labels, isLoading }: CodeSectionProps) => (
    <Stack gap="section">
        <Section title={view.codeTitle} headingLevel={2} isLoading={isLoading}>
            <Sentence segments={view.codeLead} />
            {view.fileLines.length === 0 ? null : (
                <Stack gap="identity">
                    {view.fileLines.map((line) => (
                        <Text key={line.id} as="p">
                            <Code>{line.path}</Code>
                            {line.role === "" ? null : <span>{`: ${line.role}`}</span>}
                        </Text>
                    ))}
                </Stack>
            )}
        </Section>
        <Stack gap="row">
            {view.files.map((file) => (
                <FileCard key={file.id} file={file} labels={labels} isLoading={isLoading} />
            ))}
        </Stack>
        <Section sublabel={labels.requestsLabel} isLoading={isLoading}>
                <ItemLines
                    lines={view.requests.map((row) => ({
                        id: row.id,
                        mark: <IconTile step={Number(row.n)} tone="neutral" {...ITEM_TILE} />,
                        title: <Code>{row.endpoint}</Code>,
                        description: row.call === "" ? row.does : `${row.does} · ${row.call}`,
                    }))}
                />
        </Section>
    </Stack>
)

/** Renders the static Architecture page of a lab: business flow, diagram, rationale, learner files, and situations. */
export const CourseArchitecture = (props: CourseArchitectureProps) => {
    const { view, labels } = props
    const isLoading = props.isLoading === true
    if (!view.hasArchitecture && !isLoading) {
        return <Text as="p" tone="muted">{labels.empty}</Text>
    }
    const flowMarks = narrationTermsOf(view.flow.map((step) => step.text), view.terms)
    const whyMarks = narrationTermsOf([view.why], view.terms)
    const diagramWords = {
        calls: labels.diagramCalls,
        data: labels.diagramData,
        edit: labels.diagramEdit,
        to: labels.diagramTo,
    }
    return (
        <Stack gap="region" measure="reading">
            <Section title={view.flowTitle} headingLevel={2} isLoading={isLoading}>
                <ItemLines
                    lines={view.flow.map((step, index) => ({
                        id: step.id,
                        mark: <IconTile step={index + 1} tone="neutral" {...ITEM_TILE} />,
                        title: <NarrationText text={step.text} terms={flowMarks[index] ?? []} />,
                    }))}
                />
            </Section>
            <Section title={labels.diagramTitle} headingLevel={2} isLoading={isLoading}>
                <MermaidDiagram
                    source={view.diagram}
                    label={labels.diagramLabel}
                    errorTitle={labels.diagramError}
                    isLoading={isLoading}
                    caption={labels.diagramCaption}
                    labels={diagramWords}
                    height="lg"
                />
            </Section>
            <Section title={labels.whyTitle} headingLevel={2} isLoading={isLoading}>
                <Text as="p">
                    <NarrationText text={view.why} terms={whyMarks[0] ?? []} />
                </Text>
            </Section>
            <CodeSection view={view} labels={labels} isLoading={isLoading} />
            <Stack gap="section">
                <Section title={labels.situationsTitle} headingLevel={2} isLoading={isLoading}>
                    <Text as="p" tone="muted">{labels.situationsNote}</Text>
                </Section>
                    <SituationList title={labels.situationsHappy} rows={view.situations.filter((each) => each.isNormal)} isLoading={isLoading} />
                    <SituationList title={labels.situationsUnhappy} rows={view.situations.filter((each) => !each.isNormal)} isLoading={isLoading} />
            </Stack>
        </Stack>
    )
}
