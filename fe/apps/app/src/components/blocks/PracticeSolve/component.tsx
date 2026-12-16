import {
    Alert,
    AlertDialog,
    Button,
    Cluster,
    Grid,
    Page,
    Stack,
    type PageHeaderContent,
} from "@starci/grammar/common"
import {
    PracticeEditor,
    PracticeHints,
    PracticeProblemPanel,
    PracticeResult,
    SlotView,
} from "@starci-next/ui"
import { PracticeSolutionTab, PracticeSubmissionsTab } from "./tabs"
import type { PracticeSolveBaseProps, PracticeSolveIssue, PracticeSolveView } from "./types"

interface PieceProps {
    readonly screen: PracticeSolveBaseProps
    readonly view: PracticeSolveView
    readonly isLoading: boolean
}

interface WorkProps {
    readonly screen: PracticeSolveBaseProps
    readonly isLoading: boolean
}

interface HeaderActionsProps {
    readonly screen: PracticeSolveBaseProps
    readonly view: PracticeSolveView
}

interface IssueNoticeProps {
    readonly issue: PracticeSolveIssue
    readonly wait: string
    readonly failed: string
}

const HeaderActions = (props: HeaderActionsProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    if (props.view.isAccepted && props.view.nextHref !== null && !state.isBusy) {
        return (
            <Button variant="primary" href={props.view.nextHref}>
                {labels.next}
            </Button>
        )
    }
    return (
        <Cluster gap="inline" wrap>
            <Button variant="border" isDisabled={state.isBusy || state.code.trim() === ""} onPress={on.run}>
                {labels.run}
            </Button>
            <Button
                variant="primary"
                isPending={state.isBusy}
                isDisabled={state.isBusy || state.code.trim() === ""}
                {...(state.isBusy ? { disabledReason: labels.judging } : {})}
                onPress={on.submit}
            >
                {state.isBusy ? labels.judging : labels.submit}
            </Button>
        </Cluster>
    )
}

const headerOf = (props: PracticeSolveBaseProps, view: PracticeSolveView): PageHeaderContent => {
    const { labels, state, catalogHref } = props.props
    return {
        title: view.title,
        titleScale: "standard",
        meta: view.meta,
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [
                { id: "practice", label: labels.catalog, href: catalogHref },
                { id: "pattern", label: view.patternTitle, href: view.patternHref },
                { id: "problem", label: view.title },
            ],
        },
        actions: <HeaderActions screen={props} view={view} />,
        tabs: {
            label: labels.tabsLabel,
            selectedKey: state.tab,
            onSelect: props.on.selectTab,
            items: [
                { id: "problem", label: labels.tabs.problem },
                {
                    id: "submissions",
                    label: labels.tabs.submissions,
                    ...(state.submissionsTotal === 0 ? {} : { count: state.submissionsTotal }),
                },
                { id: "solution", label: labels.tabs.solution },
            ],
        },
    }
}

const IssueNotice = (props: IssueNoticeProps) =>
    props.issue === "none" ? null : (
        <Alert
            tone={props.issue === "rateLimited" ? "cautionary" : "negative"}
            title={props.issue === "rateLimited" ? props.wait : props.failed}
        />
    )

const Work = (props: WorkProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    return (
        <Stack gap="region">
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
                onReset={on.reset}
                isLoading={props.isLoading}
            />
            <IssueNotice issue={state.issue} wait={labels.rateLimited} failed={labels.failed} />
            <PracticeResult
                state={state.result}
                onSolution={on.openSolution}
                labels={{
                    title: labels.resultTitle,
                    compileOutput: labels.compileOutput,
                    input: labels.input,
                    expected: labels.expected,
                    actual: labels.actual,
                    tests: labels.tests,
                    testsEmpty: labels.testsEmpty,
                    solutionTitle: labels.solutionResultTitle,
                    solutionText: labels.solutionResultText,
                    solutionAction: labels.solutionResultAction,
                }}
            />
        </Stack>
    )
}

const Hints = (props: PieceProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    return (
        <Stack gap="row">
            <PracticeHints
                labels={{
                    title: labels.hintsTitle,
                    note: labels.hintsNote,
                    reveal: labels.hintsReveal,
                    open: labels.hintsOpen,
                    step: on.hintStep,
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
            <IssueNotice issue={state.hintIssue} wait={labels.hintFailed} failed={labels.hintFailed} />
        </Stack>
    )
}

const ProblemTab = (props: PieceProps) => {
    const { labels } = props.screen.props
    return (
        <Grid
            kind="pair"
            leading={
                <PracticeProblemPanel
                    markdown={props.view.markdown}
                    examples={props.view.examples}
                    isLoading={props.isLoading}
                    labels={{
                        title: labels.problemTitle,
                        examples: labels.examples,
                        input: labels.input,
                        output: labels.output,
                        diagram: labels.diagram,
                        diagramError: labels.diagramError,
                    }}
                />
            }
            trailing={
                <Stack gap="region">
                    <Work screen={props.screen} isLoading={props.isLoading} />
                    <Hints {...props} />
                </Stack>
            }
        />
    )
}

/** Draws the solve page: header with trail, actions and tabs; problem statement, editor, result and hints. */
export const PracticeSolveBase = (props: PracticeSolveBaseProps) => {
    const { slot, placeholder, labels, state } = props.props
    const fallback: PageHeaderContent = {
        title: labels.loadFailedCrumb,
        titleScale: "standard",
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [{ id: "practice", label: labels.catalog, href: props.props.catalogHref }],
        },
    }
    return (
        <SlotView<PracticeSolveView, PageHeaderContent>
            slot={slot}
            placeholder={placeholder}
            labels={props.props.slotLabels}
            errorDescription={labels.loadFailedNote}
            onRetry={props.on.retry}
            header={(view) => headerOf(props, view)}
            headerFallback={fallback}
            frame={({ header, body, isLoading }) => (
                <Page header={header} isLoading={isLoading}>
                    {body}
                    <AlertDialog
                        title={labels.confirmTitle}
                        description={state.confirmText}
                        tone="cautionary"
                        confirmLabel={labels.confirmAction}
                        cancelLabel={labels.confirmCancel}
                        isOpen={state.isConfirmOpen}
                        onOpenChange={(isOpen) => {
                            if (!isOpen) props.on.cancelSolution()
                        }}
                        onConfirm={props.on.confirmSolution}
                        onCancel={props.on.cancelSolution}
                    />
                </Page>
            )}
            render={(each, isLoading) => {
                if (state.tab === "submissions") return <PracticeSubmissionsTab screen={props} isLoading={isLoading} />
                if (state.tab === "solution") return <PracticeSolutionTab screen={props} isLoading={isLoading} />
                return <ProblemTab screen={props} view={each} isLoading={isLoading} />
            }}
        />
    )
}
