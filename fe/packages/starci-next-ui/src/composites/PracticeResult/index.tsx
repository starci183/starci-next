import { Alert, CodeBlock, Section, Stack, type ListRowData } from "@starci/grammar/common"
import type { CodeCopyWords } from "../PracticeProblemPanel"

/** The state a settled verdict is drawn in: it passed or it did not. */
export type PracticeVerdictTone = "affirmative" | "negative"

/** What an example test shows: its input, the expected output and what the code printed. Hidden tests never carry one. */
export type PracticeExampleRun = {
    readonly input: string
    readonly expected: string
    readonly actual: string
}

/** One test of a run, already in words. */
export type PracticeTestRow = {
    readonly id: string
    /** "Example 1" or "Hidden test 3". */
    readonly title: string
    /** `done` has a result, `running` is the test the judge works on, `waiting` was not reached. */
    readonly status: "done" | "running" | "waiting"
    readonly isPassed: boolean
    /** Time and memory ("25 ms · 3.5 MB"), or "not run yet" / "running" for a test without a result. */
    readonly meta: string
    /** Only an example test shows its data. */
    readonly example: PracticeExampleRun | undefined
}

/** The words of the result, resolved by its block. */
export type PracticeResultLabels = {
    /** The words of the Copy command on every code block. */
    readonly code: CodeCopyWords
    readonly title: string
    readonly compileOutput: string
    readonly input: string
    readonly expected: string
    readonly actual: string
    readonly tests: string
    readonly testsEmpty: string
    readonly solutionAction: string
}

/** Where a run or submission stands. */
export type PracticeResultState =
    | { readonly kind: "idle" }
    | {
          readonly kind: "pending"
          readonly title: string
          readonly description: string
          readonly rows: ReadonlyArray<PracticeTestRow>
      }
    | {
          readonly kind: "settled"
          readonly tone: PracticeVerdictTone
          readonly title: string
          readonly description: string
          readonly compileOutput: string
          readonly rows: ReadonlyArray<PracticeTestRow>
          /** True for an accepted submission: the reference solution is offered under it. */
          readonly isAccepted: boolean
      }

/** The result of the last run or submission. */
type PracticeResultProps = {
    /** `verdict`: the one line that says where the last run stands, for the top of the page. `tests`: what it saw, under the editor. */
    readonly part: "verdict" | "tests"
    readonly state: PracticeResultState
    readonly labels: PracticeResultLabels
    /** Opens the reference solution; offered under an accepted submission. */
    readonly onSolution: () => void
}

type ExampleDetailProps = { readonly example: PracticeExampleRun; readonly labels: PracticeResultLabels }

/** The detail of an example test: what went in, what was expected and what came out. */
const ExampleDetail = (props: ExampleDetailProps) => (
    <Stack gap="inline">
        <CodeBlock
            title={props.labels.input}
            code={props.example.input}
            lineNumbers={false}
            labels={props.labels.code}
        />
        <CodeBlock
            title={props.labels.expected}
            code={props.example.expected}
            lineNumbers={false}
            labels={props.labels.code}
        />
        <CodeBlock
            title={props.labels.actual}
            code={props.example.actual}
            lineNumbers={false}
            labels={props.labels.code}
        />
    </Stack>
)

/** One test as a row: pass or fail by direction and meta text, never by colour alone. */
const rowOf = (row: PracticeTestRow, labels: PracticeResultLabels): ListRowData => ({
    id: row.id,
    title: row.title,
    meta: { text: row.meta, ...(row.status === "done" && !row.isPassed ? { tone: "danger" as const } : {}) },
    ...(row.status === "done" ? { verdict: row.isPassed ? ("success" as const) : ("danger" as const) } : {}),
    ...(row.example === undefined || row.isPassed
        ? {}
        : { detail: <ExampleDetail example={row.example} labels={labels} /> }),
})

type TestsProps = { readonly rows: ReadonlyArray<PracticeTestRow>; readonly labels: PracticeResultLabels }

/** The per-test list of a run. */
const Tests = (props: TestsProps) => (
    <Section
        kind="list"
        ariaLabel={props.labels.tests}
        empty={props.labels.testsEmpty}
        items={props.rows.map((row) => rowOf(row, props.labels))}
    />
)

/** The verdict line with its sentence; an accepted submission also offers the reference solution there. */
const Verdict = (props: Omit<PracticeResultProps, "part">) => {
    const { state, labels } = props
    if (state.kind === "idle") return null
    return (
        <Alert
            tone={state.kind === "pending" ? "informative" : state.tone}
            title={state.title}
            description={state.description}
            {...(state.kind === "settled" && state.isAccepted
                ? { action: { label: labels.solutionAction, onAction: props.onSolution } }
                : {})}
        />
    )
}

/**
 * The result of the last run or submission, in the part asked for: the verdict line, or what stands under the editor (the
 * compiler output and the test rows). Nothing is drawn while there is nothing to say.
 */
export const PracticeResult = (props: PracticeResultProps) => {
    const { state, labels } = props
    if (props.part === "verdict") return <Verdict {...props} />
    if (state.kind === "idle") return null
    const compileOutput = state.kind === "settled" ? state.compileOutput : ""
    if (compileOutput === "" && state.rows.length === 0) return null
    return (
        <Section title={labels.title} headingLevel={2}>
            <Stack gap="inline">
                {compileOutput === "" ? null : (
                    <CodeBlock
                        title={labels.compileOutput}
                        code={compileOutput}
                        lineNumbers={false}
                        labels={labels.code}
                    />
                )}
                {state.rows.length === 0 ? null : <Tests rows={state.rows} labels={labels} />}
            </Stack>
        </Section>
    )
}
