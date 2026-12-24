import {
    Alert,
    Button,
    Cluster,
    DataTable,
    IconTile,
    InlineStatus,
    Section,
    Stack,
    Text,
    type DataTableColumn,
} from "@starci/grammar/common"
import type {
    LabSubmitCheckView,
    LabMatrixView,
    LabSubmissionView,
    LabSubmitLabels,
    LabSubmitView,
    LessonLabActions,
} from "./types"
import type { ReactElement } from "react"
import { Confetti } from "../../branches/Confetti"
import { ITEM_TILE } from "../../leaves/Icon"

/** What the submit page needs: the matrix, the command, the newest submission and the words. */
type LabSubmitProps = {
    readonly matrix: LabMatrixView | undefined
    readonly submit: LabSubmitView
    readonly submission: LabSubmissionView | undefined
    readonly labels: LabSubmitLabels
    readonly on: Pick<LessonLabActions, "submit">
}

/** The Alert tone of a graded outcome. */
const toneOf = (outcome: LabSubmissionView["outcome"]) => {
    if (outcome === "passed") return "affirmative" as const
    return outcome === "waiting" ? ("informative" as const) : ("negative" as const)
}

type MatrixProps = { readonly matrix: LabMatrixView; readonly labels: LabSubmitLabels }

/** The hidden grader matrix: a row per fault, a column per step (the steps have the short names, so every column fits), a cell that says in words whether that fault at that step was survived. */
const Matrix = (props: MatrixProps) => {
    const { matrix, labels } = props
    return (
        <Section title={labels.matrix} headingLevel={3} {...(matrix.score === "" ? {} : { fact: matrix.score })}>
            <DataTable
                label={labels.matrix}
                phone="table"
                columns={
                    [
                        { id: "fault", label: labels.fault, width: "fill", minWidth: 120 },
                        ...matrix.rows.map((step) => ({ id: step.id, label: step.label, width: "fit" as const })),
                    ] satisfies DataTableColumn[]
                }
                rows={matrix.faults}
                emptyContent={labels.matrix}
                renderCell={(fault: LabMatrixView["faults"][number], column): ReactElement => {
                    if (column === "fault") return <Text>{fault.label}</Text>
                    const step = matrix.rows.find((each) => each.id === column)
                    const cell = step?.cells.find((each) => each.id === `${column}-${fault.id}`)
                    if (cell === undefined) return <Text>{""}</Text>
                    if (cell.state === undefined) return <Text tone="muted">{cell.stateLabel}</Text>
                    return <InlineStatus state={cell.state} label={cell.stateLabel} />
                }}
            />
        </Section>
    )
}

type SubmissionProps = { readonly submission: LabSubmissionView; readonly labels: LabSubmitLabels }

/** The newest submission: where it was graded, whether it passed or which hidden cells did not. */
const Submission = (props: SubmissionProps) => {
    const { submission, labels } = props
    return (
        <Stack gap="inline">
            <Text tone="muted">{labels.graded}</Text>
            <Alert
                tone={toneOf(submission.outcome)}
                title={submission.title}
                description={
                    <Stack gap="identity">
                        {submission.description === "" ? null : <Text>{submission.description}</Text>}
                        {submission.failed.length === 0 ? null : (
                            <Text>{`${labels.failedHidden} ${submission.failed.join(", ")}`}</Text>
                        )}
                    </Stack>
                }
            />
        </Stack>
    )
}

/** What the preconditions need: the two checks and the words of the page. */
type ChecksProps = {
    readonly checks: ReadonlyArray<LabSubmitCheckView>
    readonly labels: LabSubmitLabels
}

/**
 * The preconditions of the submission, one ticked line each: a Grammar `IconTile` status mark (the green check once met, the waiting ring
 * before) and what has to hold. The mark carries the state, its words are the mark's accessible name.
 */
const Checks = (props: ChecksProps) => (
    <Stack gap="row">
        <Text as="p" role="label.item">
            {props.labels.checksTitle}
        </Text>
        {props.checks.map((check) => (
            <Cluster key={check.id} gap="inline" align="center" wrap={false}>
                {/* A line of the list's content: the round 20, its tick once met, the empty circle before (owner 2026-11-28). */}
                <IconTile
                    state={check.isMet ? "done" : "notRun"}
                    ariaLabel={check.isMet ? props.labels.checkMet : props.labels.checkUnmet}
                    {...ITEM_TILE}
                />
                <Text>{check.label}</Text>
            </Cluster>
        ))}
    </Stack>
)

/**
 * The submit page: what the hidden matrix is (steps by faults, cases the learner has not seen), the matrix itself, the two preconditions
 * as ticked lines until it passed, the grading command (grey with its reason until both hold) and the newest submission worded as graded on the learner's
 * own machine. A pass hands over nothing here: the repos to compare with that follow it are the lesson page's, drawn beneath this panel.
 */
export const LabSubmit = (props: LabSubmitProps) => {
    const { submit, labels } = props
    const isPassed = props.submission?.outcome === "passed"
    return (
        <Stack gap="section">
            {/* The submission passing is the lesson's last celebration (owner 2026-11-28). */}
            <Confetti when={isPassed} />
            {/* The page's section head, drawn like every other section of a lesson (title.section 16 / 500, lessons.md "Type scale"). */}
            <Section title={labels.title} headingLevel={2}>
                <Text tone="muted">{labels.note}</Text>
            </Section>
            {props.matrix === undefined ? null : <Matrix matrix={props.matrix} labels={labels} />}
            <Stack gap="row">
                {/* Once passed, the conditions of the first grading say nothing any more. */}
                {isPassed || submit.checks.length === 0 ? null : <Checks checks={submit.checks} labels={labels} />}
                <Cluster gap="inline" wrap align="center">
                    <Button
                        variant={isPassed ? "border" : "primary"}
                        isDisabled={submit.isDisabled}
                        isPending={submit.isPending}
                        onPress={props.on.submit}
                    >
                        {isPassed ? labels.resubmit : labels.submit}
                    </Button>
                    {submit.reason === "" ? null : (
                        <Text role="body" tone="muted">
                            {submit.reason}
                        </Text>
                    )}
                </Cluster>
            </Stack>
            {props.submission === undefined ? null : <Submission submission={props.submission} labels={labels} />}
        </Stack>
    )
}
