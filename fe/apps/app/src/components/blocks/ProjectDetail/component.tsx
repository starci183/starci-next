import {
    Accordion,
    Alert,
    Button,
    DescriptionList,
    EmptyNotice,
    Input,
    Link,
    Page,
    Section,
    Stack,
    Stepper,
    type AccordionItem,
    type PageHeaderContent,
    type StepperStepState,
} from "@starci/grammar/common"
import { MilestonesCard, ProjectAside, ProjectStatus, ProjectsGlyph, RunsCard, SlotView, StateMark } from "@starci-next/ui"
import {
    slotFrameOf,
    type ProjectDetailView,
    type ProjectDetailBaseProps,
    type ProjectDetailPartProps,
} from "@/modules/types"

export type { ProjectDetailBaseProps } from "@/modules/types"

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/** The fake project with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_DETAIL_PLACEHOLDER: ProjectDetailView = {
    title: blank(10),
    meta: `${blank(8)} · ${blank(8)}`,
    state: { label: blank(6), state: undefined },
    repo: blank(24),
    repoLabel: blank(16),
    milestones: [1, 2, 3].map((index) => ({
        id: `placeholder-${index}`,
        title: blank(10),
        meta: blank(8),
        percent: 0,
        chip: { label: blank(6), state: undefined },
        href: "",
    })),
    runs: [1, 2].map((index) => ({
        id: `placeholder-${index}`,
        kind: blank(8),
        detail: blank(12),
        verdict: { label: blank(6), state: undefined },
        at: "",
    })),
    experience: [1, 2, 3].map((index) => ({ id: `placeholder-${index}`, title: blank(10), count: 0 })),
    probes: [],
    ci: { label: blank(6), state: undefined },
    ciLine: blank(12),
    deployedUrl: blank(20),
    summaries: { probes: blank(8), runs: blank(12), experience: blank(10) },
}

/** The milestone to work on: the first one with a way in that is not finished. */
const currentMilestoneOf = (view: ProjectDetailView) =>
    view.milestones.find((row) => row.href !== "" && row.chip.state !== "done")

/** What is wrong now, on top: a refused command, the secret handed once, and the red run or probe with its one way out. */
const Attention = (props: ProjectDetailPartProps) => {
    const { labels, fields, busy } = props.props
    const { broken } = props.view
    const current = currentMilestoneOf(props.view)
    if (broken === undefined && fields.issueWords === "" && fields.secret === undefined) return null
    const probeAgain = {
        label: busy.isProbing ? labels.runningProbes : labels.runProbes,
        onAction: props.on.runProbes,
    }
    const openCurrent = current === undefined ? undefined : { label: labels.openMilestone, href: current.href }
    const action = broken?.canProbeAgain === true ? probeAgain : openCurrent
    const way = action === undefined ? {} : { action }
    return (
        <Stack gap="row">
            {fields.issueWords === "" ? null : <Alert tone="negative" title={fields.issueWords} />}
            {fields.secret === undefined ? null : (
                <Stack gap="inline">
                    <Alert tone="informative" title={labels.newSecretNotice} />
                    <Input
                        id="project-new-secret"
                        name="secret"
                        label={labels.newSecret}
                        kind="text"
                        value={fields.secret}
                        isReadOnly
                        isCopyable
                        copyLabel={labels.copy}
                        copiedLabel={labels.copied}
                    />
                </Stack>
            )}
            {broken === undefined ? null : (
                <Alert
                    tone="negative"
                    title={broken.title}
                    description={broken.description}
                    {...way}
                />
            )}
        </Stack>
    )
}

/** The step a step of the connect checklist takes: the repo is the first, the first signed run the last; the first not done is the current one. */
const stepStateOf = (index: number, done: number): StepperStepState => {
    if (index < done) return "complete"
    return index === done ? "current" : "upcoming"
}

/** A project with no signed run yet: the four steps to the first one, the one the learner is on marked. The secret is in the rows below. */
const Connect = (props: ProjectDetailPartProps) => {
    const { labels } = props.props
    const done = props.view.repo === "" ? 0 : 2
    return (
        <Section title={labels.connectTitle} headingLevel={2} caption={labels.connectNote}>
            <Stepper
                label={labels.connectTitle}
                currentStepId={`step-${done}`}
                steps={labels.connectSteps.map((label, index) => ({
                    id: `step-${index}`,
                    label,
                    state: stepStateOf(index, done),
                }))}
            />
        </Section>
    )
}

/** What only supports the project, each row closed and saying its answer. */
const Details = (props: ProjectDetailPartProps) => {
    const { labels, fields } = props.props
    const { view } = props
    const answer = view.summaries
    const items: ReadonlyArray<AccordionItem> = [
        {
            id: "probes",
            title: labels.probesTitle,
            summary: answer.probes,
            content: (
                <Section ariaLabel={labels.probesTitle}>
                    <DescriptionList
                        layout="stacked"
                        items={view.probes.map((probe) => ({ id: probe.id, term: <StateMark state={probe.chip.state} label={probe.chip.label} />, description: probe.text }))}
                    />
                </Section>
            ),
        },
        {
            id: "runs",
            title: labels.runsTitle,
            summary: answer.runs,
            content: <RunsCard view={view} labels={labels} locale={fields.locale} />,
        },
        {
            id: "experience",
            title: labels.expTitle,
            summary: answer.experience,
            content: (
                <Section ariaLabel={labels.expTitle}>
                    <DescriptionList
                        items={view.experience.map((row) => ({ id: row.id, term: row.title, description: row.count }))}
                    />
                    <Link variant="head" href={labels.experienceHref}>
                        {labels.expLink}
                    </Link>
                </Section>
            ),
        },
        {
            id: "flow",
            title: labels.flowTitle,
            summary: labels.flowSummary,
            content: (
                <Section ariaLabel={labels.flowTitle}>
                    <DescriptionList
                        layout="stacked"
                        items={labels.connectFlow.map((box) => ({ id: box.title, term: box.title, description: box.note }))}
                    />
                </Section>
            ),
        },
        {
            id: "layout",
            title: labels.layoutTitle,
            summary: labels.layoutSummary,
            content: <ProjectAside labels={labels} />,
        },
    ]
    return <Accordion label={labels.detailsLabel} items={view.probes.length === 0 ? items.slice(1) : items} />
}

/** The body also draws the skeleton of the parts that have one. */
type BodyProps = ProjectDetailPartProps & { readonly isLoading: boolean }

/** The page body for a settled project or its placeholder: what is wrong, the milestones, the proof and the closed rows. */
const Body = (props: BodyProps) => {
    const { labels } = props.props
    const isUnconnected = !props.isLoading && props.view.ci.state === undefined
    return (
        <Stack gap="region">
            <Attention {...props} />
            {isUnconnected ? <Connect {...props} /> : null}
            <MilestonesCard
                rows={props.view.milestones}
                label={labels.milestones}
                emptyLabel={labels.emptyMilestones}
                isLoading={props.isLoading}
            />
            <ProjectStatus
                view={props.view}
                labels={labels}
                isLoading={props.isLoading}
                fields={props.props.fields}
                busy={props.props.busy}
                on={props.on}
            />
            <Details {...props} />
        </Stack>
    )
}

/** The band of the page: the trail, and for a settled project its state chip, repo line and the one command. */
const headerOf = (props: ProjectDetailBaseProps, view?: ProjectDetailView, loading = false): PageHeaderContent => {
    const { labels, busy } = props.props
    const trail = [{ id: "projects", label: labels.pageTitle, href: labels.pageHref }]
    if (view === undefined) {
        return { title: labels.pageTitle, breadcrumbs: { label: labels.breadcrumbs, items: trail } }
    }
    return {
        title: view.title,
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [...trail, { id: "project", ...(loading ? { label: "", isLoading: true as const } : { label: view.title }) }],
        },
        meta: view.meta,
        status: <StateMark state={view.state.state} label={view.state.label} />,
        actions: (
            <Button variant="border" isPending={busy.isSyncing} onPress={props.on.sync}>
                {busy.isSyncing ? labels.syncing : labels.sync}
            </Button>
        ),
    }
}

/**
 * Draws one project in one column of reading width: the header with the trail, state and sync command, what is wrong, the milestones,
 * the proof and the closed rows of support. A project that is not there keeps a title and says so with the way back.
 */
export const ProjectDetailBase = (props: ProjectDetailBaseProps) => {
    const { labels, slot, placeholder, slotLabels } = props.props
    if (props.props.isNotFound) {
        return (
            <Page measure="reading" header={headerOf(props)}>
                <EmptyNotice
                    scope="page"
                    isError
                    reason="missing"
                    media={{ icon: ProjectsGlyph }}
                    message={labels.notFound}
                    description={labels.notFoundText}
                    secondary={{ label: labels.back, href: labels.pageHref }}
                />
            </Page>
        )
    }
    const { isLoading, header } = slotFrameOf(slot, placeholder, {
        header: (settled, loading) => headerOf(props, settled, loading),
        headerFallback: headerOf(props),
    })
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            {"isError" in slot ? (
                <EmptyNotice
                    scope="page"
                    isError
                    reason={slot.reason ?? "failed"}
                    message={slotLabels.error}
                    actionLabel={slotLabels.retry}
                    onAction={props.on.retry}
                />
            ) : (
                <SlotView<ProjectDetailView>
                    labels={slotLabels}
                    placeholder={placeholder}
                    slot={slot}
                    onRetry={props.on.retry}
                    render={(settled, loading) => (
                        <Body view={settled} isLoading={loading} props={props.props} on={props.on} />
                    )}
                />
            )}
        </Page>
    )
}
