import {
    Alert,
    Badge,
    Cluster,
    CodeBlock,
    DataTable,
    diffCode,
    Disclosure,
    IconTile,
    Section,
    Stack,
    Sublabel,
    Text,
    type DataTableColumn,
} from "@starci/grammar/common"
import { useCodeTokens } from "@starci/grammar/core/ext/markdown/react"
import type { ReactElement } from "react"
import { ITEM_TILE } from "../../leaves/Icon"
import { InterviewerQuote, NarrationText } from "../Narration"
import type {
    CourseAuditCaseView,
    CourseAuditExpectedView,
    CourseAuditFindingView,
    CourseAuditLabels,
    CourseAuditPathView,
    CourseAuditVerdictView,
} from "./types"

const VERDICT_STATE = { easy: "done", stumble: "waiting", lost: "error" } as const
const IMPACT_TONE = { high: "success", medium: "info", low: "muted" } as const
const STATUS_TONE = { open: "warning", fixed: "success", deferred: "muted" } as const
const KIND_TONE = { happy: "neutral", unhappy: "accent" } as const

type VerdictLineProps = { readonly line: CourseAuditVerdictView; readonly isLoading: boolean }

/** One verdict line: status mark, title and note. */
export const VerdictLine = (props: VerdictLineProps) => (
    <Cluster gap="inline" align="start" wrap={false}>
        <IconTile
            state={VERDICT_STATE[props.line.verdict]}
            ariaLabel={props.line.verdictLabel}
            isLoading={props.isLoading}
            {...ITEM_TILE}
        />
        <Stack gap="identity">
            <Text as="p" isStrong isLoading={props.isLoading}>
                {props.line.title === "" ? props.line.verdictLabel : `${props.line.title} · ${props.line.verdictLabel}`}
            </Text>
            <Text as="p" tone="muted">
                <NarrationText text={props.line.note} />
            </Text>
        </Stack>
    </Cluster>
)

type LabelledProps = { readonly label: string; readonly text: string }

const Labelled = (props: LabelledProps) =>
    props.text === "" ? null : (
        <Text as="p">
            <Text as="span" tone="muted">{`${props.label}: `}</Text>
            <NarrationText text={props.text} />
        </Text>
    )

type ExpectedChangeProps = { readonly change: CourseAuditExpectedView; readonly isLoading: boolean }

const ExpectedChange = (props: ExpectedChangeProps) => {
    const { change } = props
    const tokens = useCodeTokens(diffCode(change.diff), change.language === "" ? undefined : change.language)
    return (
        <Stack gap="identity">
            <Text as="p">
                <NarrationText text={change.what} />
            </Text>
            <CodeBlock
                diff={change.diff}
                path={change.file}
                {...(change.language === "" ? {} : { language: change.language })}
                {...(tokens === undefined ? {} : { tokens })}
                isLoading={props.isLoading}
            />
        </Stack>
    )
}

type CaseBlockProps = {
    readonly item: CourseAuditCaseView
    readonly labels: CourseAuditLabels
    readonly isLoading: boolean
}

/** One audited case block with warnings, prompt, expected changes, and learning shift. */
export const CaseBlock = (props: CaseBlockProps) => {
    const { item, labels, isLoading } = props
    return (
        <Section title={item.title} headingLevel={3} caption={item.kindLabel} isLoading={isLoading}>
            <Stack gap="inline">
                <VerdictLine line={{ ...item.verdict, title: "" }} isLoading={isLoading} />
                {item.warnings.map((warning) => (
                    <Alert
                        key={warning.id}
                        tone="cautionary"
                        title={warning.title}
                        description={<NarrationText text={warning.text} />}
                    />
                ))}
                {item.situation === "" ? null : <InterviewerQuote quote={item.situation} />}
                <Labelled label={labels.questionLabel} text={item.question} />
                {item.conditions.length === 0 ? null : (
                    <Stack gap="identity">
                        <Text as="p" tone="muted">{labels.conditionsLabel}</Text>
                        {item.conditions.map((condition) => (
                            <Text key={condition} as="p">
                                {"· "}
                                <NarrationText text={condition} />
                            </Text>
                        ))}
                    </Stack>
                )}
                {item.hints.length === 0 ? null : (
                    <Disclosure
                        kind="quiet"
                        headingLevel={4}
                        title={`${labels.hintsLabel} (${String(item.hints.length)})`}
                        body={
                            <Stack gap="identity">
                                {item.hints.map((hint, index) => (
                                    <Text key={hint} as="p">
                                        {`${String(index + 1)}. `}
                                        <NarrationText text={hint} />
                                    </Text>
                                ))}
                            </Stack>
                        }
                    />
                )}
                <Stack gap="identity">
                    <Sublabel>{labels.expectedTitle}</Sublabel>
                    {item.expected.length === 0 ? (
                        <Text as="p" tone="muted">{labels.expectedEmpty}</Text>
                    ) : (
                        item.expected.map((change) => (
                            <ExpectedChange key={change.id} change={change} isLoading={isLoading} />
                        ))
                    )}
                </Stack>
                <Stack gap="identity">
                    <Labelled label={labels.learnsLabel} text={item.learns} />
                    <Labelled label={labels.shiftLabel} text={item.shift} />
                    <Labelled label={labels.interviewLabel} text={item.interview} />
                    <div>
                        <Badge tone={IMPACT_TONE[item.impact]}>{item.impactLabel}</Badge>
                    </div>
                </Stack>
            </Stack>
        </Section>
    )
}

type FindingRowProps = {
    readonly finding: CourseAuditFindingView
    readonly labels: CourseAuditLabels
    readonly withPage: boolean
}

/** One audit finding with quote, rationale, fix, and status badges. */
export const FindingRow = (props: FindingRowProps) => {
    const { finding, labels } = props
    return (
        <Stack gap="row">
            <InterviewerQuote quote={finding.quote} />
            <Labelled label={labels.whyLabel} text={finding.why} />
            <Labelled label={labels.fixLabel} text={finding.fix} />
            <Cluster gap="inline">
                {props.withPage ? <Badge tone="neutral">{finding.pageLabel}</Badge> : null}
                <Badge tone={finding.kind === "lint" ? "info" : "accent"}>{finding.kindLabel}</Badge>
                <Badge tone={STATUS_TONE[finding.status]}>{finding.statusLabel}</Badge>
            </Cluster>
        </Stack>
    )
}

type PathsTableProps = {
    readonly paths: ReadonlyArray<CourseAuditPathView>
    readonly labels: CourseAuditLabels
    readonly isLoading: boolean
}

/** Summary table of all happy and unhappy paths in the audited lesson. */
export const PathsTable = (props: PathsTableProps) => {
    const { labels } = props
    const columns: ReadonlyArray<DataTableColumn<CourseAuditPathView>> = [
        { id: "number", label: labels.paths.number, isNumeric: true, width: "fit" },
        { id: "path", label: labels.paths.path, isRowHeader: true, width: "fill", truncate: false, minWidth: 160 },
        { id: "kind", label: labels.paths.kind, priority: "low", width: "fit" },
        { id: "fault", label: labels.paths.fault, priority: "low", width: 200, truncate: false },
        { id: "proves", label: labels.paths.proves, priority: "low", width: 220, truncate: false },
        { id: "shift", label: labels.paths.shift, priority: "low", width: 220, truncate: false },
        { id: "impact", label: labels.paths.impact, width: "fit" },
        { id: "mechanical", label: labels.paths.mechanical, width: "fit" },
    ]
    const renderCell = (row: CourseAuditPathView, columnId: string): ReactElement | null => {
        if (columnId === "number") return <Text>{String(row.number)}</Text>
        if (columnId === "path") return <Text overflow="wrap"><NarrationText text={row.title} /></Text>
        if (columnId === "kind") return <Badge tone={KIND_TONE[row.kind]}>{row.kindLabel}</Badge>
        if (columnId === "fault") return <NarrationText text={row.fault} />
        if (columnId === "proves") return <NarrationText text={row.proves} />
        if (columnId === "shift") return <NarrationText text={row.shift} />
        if (columnId === "impact") return <Badge tone={IMPACT_TONE[row.impact]}>{row.impactLabel}</Badge>
        return row.isMechanical ? <Badge tone="warning">{labels.mechanicalMark}</Badge> : null
    }
    return (
        <DataTable
            label={labels.pathsTitle}
            columns={columns}
            rows={props.paths}
            renderCell={renderCell}
            emptyContent={null}
            phone="table"
            isLoading={props.isLoading}
        />
    )
}
