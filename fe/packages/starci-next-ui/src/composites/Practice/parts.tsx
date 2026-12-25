import { Alert, Stack } from "@starci/grammar/common"
import { PracticeEditor } from "../PracticeEditor"
import { PracticeHints } from "../PracticeHints"
import { PracticeProblemPanel } from "../PracticeProblemPanel"
import { PracticeResult } from "../PracticeResult"
import type { PracticeSolveBaseProps, PracticeSolveView } from "./types"

interface PracticeNoticeProps {
    readonly screen: PracticeSolveBaseProps
}

interface PracticeProblemSideProps {
    readonly screen: PracticeSolveBaseProps
    readonly view: PracticeSolveView
    readonly isLoading: boolean
}

interface PracticeWorkSideProps {
    readonly screen: PracticeSolveBaseProps
    readonly isLoading: boolean
}

const resultLabelsOf = (screen: PracticeSolveBaseProps) => {
    const { labels } = screen.props
    return {
        title: labels.resultTitle,
        code: { copy: labels.copy, copied: labels.copied, copyError: labels.copyError },
        compileOutput: labels.compileOutput,
        input: labels.input,
        expected: labels.expected,
        actual: labels.actual,
        tests: labels.tests,
        testsEmpty: labels.testsEmpty,
        solutionAction: labels.solutionResultAction,
    }
}

/** What is waiting: the run limit that was reached, and the verdict of the last run that went through. */
export const PracticeNotice = (props: PracticeNoticeProps) => {
    const { labels, state } = props.screen.props
    return (
        <Stack gap="inline">
            {state.issue === "rateLimited" ? <Alert tone="cautionary" title={labels.rateLimited} /> : null}
            <PracticeResult
                part="verdict"
                state={state.result}
                onSolution={props.screen.on.openSolution}
                labels={resultLabelsOf(props.screen)}
            />
        </Stack>
    )
}

/** The statement side of the working surface: the problem, its examples and the folded hints. */
export const PracticeProblemSide = (props: PracticeProblemSideProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    return (
        <>
            <PracticeProblemPanel
                markdown={props.view.markdown}
                examples={props.view.examples}
                isLoading={props.isLoading}
                labels={{
                    title: labels.problemTitle,
                    examples: labels.examples,
                    input: labels.input,
                    output: labels.output,
                    code: { copy: labels.copy, copied: labels.copied, copyError: labels.copyError },
                    diagram: labels.diagram,
                    diagramError: labels.diagramError,
                }}
            />
            <PracticeHints
                labels={{
                    title: labels.hintsTitle,
                    note: labels.hintsNote,
                    reveal: labels.hintsReveal,
                    summary: labels.hintsSummary,
                    step: on.hintStep,
                    code: { copy: labels.copy, copied: labels.copied, copyError: labels.copyError },
                    diagram: labels.diagram,
                    diagramError: labels.diagramError,
                }}
                total={props.view.hintsTotal}
                revealed={state.hints}
                isRevealing={state.isRevealingHint}
                isDisabled={props.isLoading}
                onReveal={on.reveal}
                isLoading={props.isLoading}
            />
        </>
    )
}

/** The work side of the surface: the editor and, under it, what the last run saw test by test. */
export const PracticeWorkSide = (props: PracticeWorkSideProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    return (
        <>
            <PracticeEditor
                labels={{
                    title: labels.editorTitle,
                    language: labels.language,
                    code: labels.code,
                    judgeNote: labels.judgeNote,
                    reset: labels.reset,
                }}
                languages={state.languages}
                language={state.language}
                value={state.code}
                onLanguage={on.language}
                onChange={on.write}
                onReset={on.askReset}
                isLoading={props.isLoading}
            />
            <PracticeResult
                part="tests"
                state={state.result}
                onSolution={on.openSolution}
                labels={resultLabelsOf(props.screen)}
            />
        </>
    )
}
