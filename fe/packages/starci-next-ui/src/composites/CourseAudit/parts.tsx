import {
    Accordion,
    Section,
    Badge,
    Cluster,
    CodeBlock,
    DataTable,
    diffCode,
    Disclosure,
    IconTile,
    Stack,
    Sublabel,
    Text,
    type DataTableColumn,
    type SectionRow,
} from "@starci/grammar/common"
import { useCodeTokens } from "@starci/grammar/core/ext/markdown/react"
import type { ReactElement } from "react"
import { ITEM_TILE } from "../../leaves/Icon"
import { InterviewerQuote, NarrationText } from "../Narration"
import type {
    CourseAuditCaseView,
    CourseAuditExpectedView,
    CourseAuditFindingGroupView,
    CourseAuditFindingView,
    CourseAuditLabels,
    CourseAuditPathView,
    CourseAuditVerdictView,
} from "./types"

const VERDICT_STATE = { easy: "done", stumble: "waiting", lost: "error" } as const
const STATUS_STATE = { open: "waiting", fixed: "done", deferred: "pending" } as const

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

/** The body of one audited case: verdict, prompt, expected changes and learning shift (its warnings stand open above the list). */
export const CaseBlock = (props: CaseBlockProps) => {
    const { item, labels, isLoading } = props
    return (
        <Stack gap="inline">
            <VerdictLine line={{ ...item.verdict, title: "" }} isLoading={isLoading} />
            {item.situation === "" ? null : <InterviewerQuote quote={item.situation} />}
            <Labelled label={labels.questionLabel} text={item.question} />
            {item.conditions.length === 0 ? null : (
                <Stack gap="identity">
                    <Text as="p" tone="muted">
                        {labels.conditionsLabel}
                    </Text>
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
                    <Text as="p" tone="muted">
                        {labels.expectedEmpty}
                    </Text>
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
                    <Text tone="muted">{item.impactLabel}</Text>
                </div>
            </Stack>
        </Stack>
    )
}

/** One audit finding as a list row: the quoted words, where it stands and its status, then the rationale and the fix. */
export const findingRowOf = (
    finding: CourseAuditFindingView,
    labels: CourseAuditLabels,
    withPage: boolean,
): SectionRow => ({
    id: finding.id,
    title: finding.quote,
    description: withPage ? `${finding.pageLabel} · ${finding.kindLabel}` : finding.kindLabel,
    badges: [{ state: STATUS_STATE[finding.status], label: finding.statusLabel }],
    detail: (
        <Stack gap="identity">
            <Labelled label={labels.whyLabel} text={finding.why} />
            <Labelled label={labels.fixLabel} text={finding.fix} />
        </Stack>
    ),
})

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
        // The mark stands only on the exception: with none the column would be an empty hole.
        ...(props.paths.some((path) => path.isMechanical)
            ? [{ id: "mechanical", label: labels.paths.mechanical, width: "fit" as const }]
            : []),
    ]
    const renderCell = (row: CourseAuditPathView, columnId: string): ReactElement | null => {
        if (columnId === "number") return <Text>{String(row.number)}</Text>
        if (columnId === "path")
            return (
                <Text overflow="wrap">
                    <NarrationText text={row.title} />
                </Text>
            )
        if (columnId === "kind") return <Text>{row.kindLabel}</Text>
        if (columnId === "fault")
            return (
                <Text overflow="wrap">
                    <NarrationText text={row.fault} />
                </Text>
            )
        if (columnId === "proves")
            return (
                <Text overflow="wrap">
                    <NarrationText text={row.proves} />
                </Text>
            )
        if (columnId === "shift")
            return (
                <Text overflow="wrap">
                    <NarrationText text={row.shift} />
                </Text>
            )
        if (columnId === "impact") return <Text>{row.impactLabel}</Text>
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

type CasesProps = {
    readonly cases: ReadonlyArray<CourseAuditCaseView>
    readonly labels: CourseAuditLabels
    readonly isLoading: boolean
}

/** Every audited case, closed, its row saying its kind, how the reader got through it, how much it teaches and what it warns of. */
export const Cases = (props: CasesProps) => (
    <Section title={props.labels.casesTitle} headingLevel={2} isLoading={props.isLoading}>
        <Accordion
            label={props.labels.casesTitle}
            headingLevel={3}
            allowsMultipleExpanded
            items={props.cases.map((item) => ({
                id: item.id,
                title: item.title,
                summary: [
                    item.kindLabel,
                    item.verdict.verdictLabel,
                    item.impactLabel,
                    ...item.warnings.map((warning) => warning.title),
                ].join(" · "),
                content: <CaseBlock item={item} labels={props.labels} isLoading={props.isLoading} />,
            }))}
        />
    </Section>
)

type AllFindingsProps = {
    readonly groups: ReadonlyArray<CourseAuditFindingGroupView>
    readonly labels: CourseAuditLabels
}

/** Every finding by page, one closed row a page with its count. */
export const AllFindings = (props: AllFindingsProps) => (
    <Section title={props.labels.allTitle} headingLevel={2}>
        {props.groups.length === 0 ? (
            <Text as="p" tone="muted">
                {props.labels.findingsEmpty}
            </Text>
        ) : (
            <Accordion
                label={props.labels.allTitle}
                headingLevel={3}
                allowsMultipleExpanded
                items={props.groups.map((group) => ({
                    id: group.id,
                    title: group.title,
                    summary: props.labels.findingsCount(group.findings.length),
                    content: (
                        <Section
                            kind="list"
                            ariaLabel={group.title}
                            empty={
                                <Text as="p" tone="muted">
                                    {props.labels.findingsEmpty}
                                </Text>
                            }
                            items={group.findings.map((finding) => findingRowOf(finding, props.labels, false))}
                        />
                    ),
                }))}
            />
        )}
    </Section>
)
