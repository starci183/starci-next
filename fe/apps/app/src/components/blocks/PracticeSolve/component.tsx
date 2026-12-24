import {
    AlertDialog,
    Button,
    Cluster,
    EmptyNotice,
    Page,
    Pane,
    PaneGrid,
    PaneSection,
    Stack,
    type PageHeaderContent,
} from "@starci/grammar/common"
import {
    PracticeNotice,
    PracticeProblemSide,
    PracticeSolutionTab,
    PracticeSubmissionsTab,
    PracticeWorkSide,
    SlotView,
} from "@starci-next/ui"
import {
    slotFrameOf,
    type PracticeSolveBaseProps,
    type PracticeSolveView,
} from "@/modules/types"

interface HeaderActionsProps {
    readonly screen: PracticeSolveBaseProps
    readonly view: PracticeSolveView
}

const HeaderActions = (props: HeaderActionsProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    if (props.view.isAccepted && props.view.nextHref !== null && !state.isBusy) {
        return (
            <Button variant="primary" href={props.view.nextHref} endArrow>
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

/** The submissions tab with nothing in it: its notice holds the one command, writing the first submission, so the header offers none. */
const isWithoutSubmission = (state: PracticeSolveBaseProps["props"]["state"]): boolean =>
    state.tab === "submissions" && state.submissionsStatus === "ready" && state.submissions.length === 0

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
        ...(isWithoutSubmission(state) ? {} : { actions: <HeaderActions screen={props} view={view} /> }),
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

/** True while the last run or submission has something to say: it then stands on top of whichever tab is open. */
const hasNotice = (props: PracticeSolveBaseProps): boolean =>
    props.props.state.issue !== "none" || props.props.state.result.kind !== "idle"

/** The pane arrangement of the working surface, with and without the verdict band across the top. */
const PLAIN_PANES = {
    areas: { base: ["problem", "work"], medium: ["problem work"] },
    rows: { base: ["auto", "auto"], medium: ["fill"] },
} as const

const NOTICED_PANES = {
    areas: { base: ["notice", "problem", "work"], medium: ["notice notice", "problem work"] },
    rows: { base: ["auto", "auto", "auto"], medium: ["auto", "fill"] },
} as const

interface SolvePartProps {
    readonly screen: PracticeSolveBaseProps
}

/** The problem could not be read: one notice; a problem that is gone offers the way back instead of a retry. */
const ProblemFailed = (props: SolvePartProps) => {
    const { labels, slotLabels, catalogHref, slot } = props.screen.props
    const reason = "isError" in slot ? slot.reason : undefined
    const way =
        reason === "missing"
            ? { secondary: { label: labels.catalog, href: catalogHref } }
            : { actionLabel: slotLabels.retry, onAction: props.screen.on.retry }
    return (
        <EmptyNotice
            scope="page"
            isError
            {...(reason === undefined ? {} : { reason })}
            message={slotLabels.error}
            description={labels.loadFailedNote}
            {...way}
        />
    )
}

/** The header of a problem that could not be read: the way back to the catalog and nothing to press. */
const fallbackHeaderOf = (props: PracticeSolveBaseProps): PageHeaderContent => {
    const { labels, catalogHref } = props.props
    return {
        title: labels.loadFailedCrumb,
        titleScale: "standard",
        breadcrumbs: { label: labels.breadcrumbs, items: [{ id: "practice", label: labels.catalog, href: catalogHref }] },
    }
}

/** The one-column tabs, submissions and solution, under whatever the last run said. */
const ColumnBody = (props: SolvePartProps) => {
    const { slot, placeholder, slotLabels, state } = props.screen.props
    return (
        <SlotView<PracticeSolveView>
            slot={slot}
            placeholder={placeholder}
            labels={slotLabels}
            render={(_, loading) => (
                <Stack gap="section">
                    {hasNotice(props.screen) ? <PracticeNotice screen={props.screen} /> : null}
                    {state.tab === "submissions" ? (
                        <PracticeSubmissionsTab screen={props.screen} isLoading={loading} />
                    ) : (
                        <PracticeSolutionTab screen={props.screen} isLoading={loading} />
                    )}
                </Stack>
            )}
        />
    )
}

/** The question asked before the model solution is shown to someone who has not solved the problem. */
const SolutionDialog = (props: SolvePartProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    return (
        <AlertDialog
            title={labels.confirmTitle}
            description={state.confirmText}
            tone="cautionary"
            confirmLabel={labels.confirmAction}
            cancelLabel={labels.confirmCancel}
            isOpen={state.isConfirmOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) on.cancelSolution()
            }}
            onConfirm={on.confirmSolution}
            onCancel={on.cancelSolution}
        />
    )
}

/** The question asked before the starter code replaces what the learner wrote and its saved draft. */
const ResetDialog = (props: SolvePartProps) => {
    const { labels, state } = props.screen.props
    const { on } = props.screen
    return (
        <AlertDialog
            title={labels.resetTitle}
            description={labels.resetText}
            confirmLabel={labels.resetConfirm}
            cancelLabel={labels.resetKeep}
            isOpen={state.isResetOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) on.cancelReset()
            }}
            onConfirm={on.confirmReset}
            onCancel={on.cancelReset}
        />
    )
}

/** Draws the solve page: header with trail, actions and tabs; the problem tab is a two-pane working surface, the others one column. */
export const PracticeSolveBase = (props: PracticeSolveBaseProps) => {
    const { slot, placeholder, labels, state } = props.props
    const { isLoading, header } = slotFrameOf(slot, placeholder, {
        header: (view) => headerOf(props, view),
        headerFallback: fallbackHeaderOf(props),
    })
    const isWorkspace = state.tab === "problem" && ("items" in slot || "isLoading" in slot)
    const dialog = <SolutionDialog screen={props} />
    if (isWorkspace) {
        const view = "items" in slot ? slot.items : placeholder
        const isNoticed = hasNotice(props)
        const panes = isNoticed ? NOTICED_PANES : PLAIN_PANES
        return (
            <Page chrome="panes" layout="workspace" header={header} isLoading={isLoading}>
                <PaneGrid
                    label={labels.tabs.problem}
                    areas={panes.areas}
                    columns={{ base: ["fill"], medium: ["fill", "fill"] }}
                    rows={panes.rows}
                >
                    {isNoticed ? (
                        <Pane area="notice" content="full">
                            <PaneSection>
                                <PracticeNotice screen={props} />
                            </PaneSection>
                        </Pane>
                    ) : null}
                    <Pane area="problem" content="full" scroll label={labels.problemTitle}>
                        <PaneSection gap="section">
                            <PracticeProblemSide screen={props} view={view} isLoading={isLoading} />
                        </PaneSection>
                    </Pane>
                    <Pane area="work" content="full" scroll label={labels.editorTitle}>
                        <PaneSection gap="section">
                            <PracticeWorkSide screen={props} isLoading={isLoading} />
                            {dialog}
                            <ResetDialog screen={props} />
                        </PaneSection>
                    </Pane>
                </PaneGrid>
            </Page>
        )
    }
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            {"isError" in slot ? <ProblemFailed screen={props} /> : <ColumnBody screen={props} />}
            {dialog}
        </Page>
    )
}
