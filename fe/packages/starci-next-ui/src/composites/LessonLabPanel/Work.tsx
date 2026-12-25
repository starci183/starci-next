import {
    Alert,
    Badge,
    CodeBlock,
    DescriptionList,
    EmptyNotice,
    InlineStatus,
    Section,
    Select,
    Stack,
    SurfaceCard,
    Tabs,
    Terminal,
    Text,
    type MarkState,
} from "@starci/grammar/common"
import { useCodeTokens } from "@starci/grammar/core/ext/markdown/react"
import type {
    LabBenchTab,
    LabCaseLabels,
    LabCaseResultView,
    LabCaseState,
    LabWorkLabels,
    LabWorkView,
    LessonLabActions,
} from "./types"

/** What the lab column needs: the view, the words and what the learner does. */
type LabWorkProps = {
    readonly work: LabWorkView
    readonly labels: LabWorkLabels
    readonly isLoading: boolean
    readonly on: Pick<LessonLabActions, "selectFile" | "selectTab">
}

/** The status mark each case state draws. */
const MARK_OF: Readonly<Record<LabCaseState, MarkState>> = {
    notRun: "notRun",
    running: "running",
    passed: "done",
    failed: "error",
}

/** The file on screen as a read-only code block; a file the machine did not send says so. */
const Code = (props: Pick<LabWorkProps, "work" | "labels" | "isLoading">) => {
    const { work, labels } = props
    // Shiki's colours made in the browser, as on the architecture page;
    // plain text until they are ready. The hook runs before the early returns.
    const shown = work.code === undefined || work.code.isOmitted ? undefined : work.code
    const tokens = useCodeTokens(
        shown?.code ?? "",
        shown === undefined || shown.language === "" ? undefined : shown.language,
    )
    if (work.code === undefined) return <EmptyNotice mark="none" message={labels.noFile} />
    if (work.code.isOmitted) return <EmptyNotice mark="none" message={labels.omitted} />
    return (
        <CodeBlock
            code={work.code.code}
            {...(tokens === undefined ? {} : { tokens })}
            language={work.code.language}
            // With a picker above, the picker names the file: the block keeps the name for assistive technology only.
            {...(work.files.length > 1 ? { label: work.code.path } : { path: work.code.path })}
            highlightLines={work.code.highlightLines}
            note={work.code.isLearnerFile ? labels.learnerFile : labels.otherFile}
            isLoading={props.isLoading}
            labels={{ copy: labels.codeCopy, copied: labels.codeCopied, copyError: labels.codeCopyFailed }}
        />
    )
}

/** The code, under a picker of the synced files when there is more than one to pick from. */
const Files = (props: LabWorkProps) => (
    <Stack gap="row">
        {props.work.files.length > 1 ? (
            <Select
                label={props.labels.files}
                isLabelHidden
                prefix={props.labels.files}
                options={props.work.files.map((path) => ({ id: path, label: path }))}
                value={props.work.selectedPath}
                isLoading={props.isLoading}
                onValueChange={(path) => props.on.selectFile(path ?? "")}
            />
        ) : null}
        <Code work={props.work} labels={props.labels} isLoading={props.isLoading} />
    </Stack>
)

type FailureProps = { readonly result: LabCaseResultView; readonly labels: LabCaseLabels; readonly isCompared: boolean }

const brokenInvariantsOf = (result: LabCaseResultView): ReadonlyArray<string> => {
    if (result.invariants.length > 0) return result.invariants
    return result.invariant === "" ? [] : [result.invariant]
}

/** The failed invariant of a red case: what it says, what was expected and what was found. */
const Failure = (props: FailureProps) => {
    const { result, labels } = props
    // The open case beside this tab already marks the broken condition: beside a comparison it is not said again. A condition the
    // case cannot word (only the run's message) is still shown here.
    const broken = props.isCompared && result.invariants.length > 0 ? [] : brokenInvariantsOf(result)
    const details = [
        { id: "expected", term: labels.expected, description: result.expected },
        { id: "actual", term: labels.actual, description: result.actual },
    ].filter((item) => item.description !== "")
    return (
        <Stack gap="section">
            {broken.length === 0 ? null : (
                <Section sublabel={labels.invariant}>
                    <Stack gap="inline">
                        {broken.map((text) => (
                            <Alert key={text} tone="negative" title={text} />
                        ))}
                    </Stack>
                </Section>
            )}
            {details.length === 0 ? null : (
                <Section sublabel={labels.compare}>
                    <DescriptionList isDivided items={details} />
                </Section>
            )}
        </Stack>
    )
}

type CaseResultProps = { readonly result: LabCaseResultView | undefined; readonly labels: LabCaseLabels }

/** The result of the current case the page passes in: its state in words and, when red, the invariant that failed. */
const CaseResult = (props: CaseResultProps) => {
    const { result, labels } = props
    if (result === undefined) return <EmptyNotice mark="none" message={labels.none} />
    // A red run with something to compare: the tab is the comparison; the state already stands on the open case's row.
    const isCompared = result.state === "failed" && (result.expected !== "" || result.actual !== "")
    const status = isCompared ? null : <InlineStatus state={MARK_OF[result.state]} label={result.stateLabel} />
    return (
        <Section title={result.title === "" ? labels.title : result.title} headingLevel={3}>
            <Stack gap="inline">
                {/* A case not run yet says so once: the sentence, with no status line saying it again above. */}
                {result.state === "notRun" ? (
                    <Text role="body" tone="muted">
                        {labels.notRun}
                    </Text>
                ) : (
                    status
                )}
                {result.state === "failed" ? <Failure result={result} labels={labels} isCompared={isCompared} /> : null}
            </Stack>
        </Section>
    )
}

/** The last lines of each service. */
const Logs = (props: Pick<LabWorkProps, "work" | "labels">) =>
    props.work.logs.length === 0 ? (
        <EmptyNotice mark="none" message={props.labels.logsEmpty} />
    ) : (
        <Stack gap="row">
            {props.work.logs.map((log) => (
                <Terminal key={log.service} label={log.service} lines={log.lines} />
            ))}
        </Stack>
    )

/** The tab a key names; the key of a tab that does not exist keeps the case. */
const benchTabOf = (key: string): LabBenchTab => (key === "logs" ? "logs" : "case")

type LabWorkSubProps = Pick<LabWorkProps, "work" | "labels" | "on">

/** The region tabs under the code: the result of the current case and the service logs. */
const Bench = (props: LabWorkSubProps) => {
    const { work, labels } = props
    return (
        <Stack gap="row">
            <Tabs
                label={labels.benchTabs}
                selectedKey={work.tab}
                items={[
                    { id: "case", label: labels.caseTab },
                    { id: "logs", label: labels.logs },
                ]}
                onSelect={(key) => props.on.selectTab(benchTabOf(key))}
            />
            {work.tab === "logs" ? (
                <Logs work={work} labels={labels} />
            ) : (
                <CaseResult result={work.caseResult} labels={labels.case} />
            )}
        </Stack>
    )
}

/** The relay's state as the badge at the end of the file card's head (the canvas puts it there): running in success, stopped in warning. */
const RelayBadge = (props: Pick<LabWorkProps, "work" | "labels">) => (
    <Badge tone={props.work.isOnline ? "success" : "warning"} isDot isLive>
        {props.work.isOnline ? props.labels.relayOn : props.labels.relayOff}
    </Badge>
)

/**
 * The lab column of a loop page on the learner's machine, one card: the relay's state in its head, the ONE learner file as read-only code
 * (the faulty lines the page marks, a select above it when other files are synced), then the result of the current case or the service
 * logs, and the line that saving the file runs the case again.
 */
export const LabWork = (props: LabWorkProps) => (
    <SurfaceCard
        label={props.labels.title}
        headingLevel={2}
        isLoading={props.isLoading}
        labelEnd={<RelayBadge work={props.work} labels={props.labels} />}
    >
        <Stack gap="section">
            <Files {...props} />
            <Bench {...props} />
            <Stack gap="identity">
                <Text role="caption" tone="muted">
                    {props.labels.saveNote}
                </Text>
                {props.work.lastSynced === "" ? null : (
                    <Text role="caption" tone="muted">
                        {props.labels.lastSynced(props.work.lastSynced)}
                    </Text>
                )}
            </Stack>
        </Stack>
    </SurfaceCard>
)
