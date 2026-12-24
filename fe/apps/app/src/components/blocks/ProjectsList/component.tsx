import {
    Accordion,
    Alert,
    Button,
    CopyField,
    EmptyNotice,
    Meter,
    Page,
    Section,
    Stack,
    type ListRowData,
} from "@starci/grammar/common"
import { ProjectsGlyph, SlotView } from "@starci-next/ui"
import type {
    ProjectRowView,
    ProjectsListBaseProps,
    ProjectsListData,
    ProjectsListView,
} from "@/modules/types"

export type { ProjectsListBaseProps, ProjectsListView } from "@/modules/types"

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/**
 * The fake list with the geometry of a settled one: the four figures and three rows, each with its folder mark, its two lines and its
 * meter. It is drawn by the ready tree with `isLoading` while the first read runs, so the skeleton is the page it becomes.
 */
export const PROJECTS_LIST_PLACEHOLDER: ProjectsListView = {
    figures: { proved: 0, practising: 0, milestonesDone: 0, milestonesTotal: 0, cvLines: 0 },
    rows: [1, 2, 3].map((index) => ({
        id: `placeholder-${index}`,
        name: blank(10),
        repo: blank(16),
        kindLabel: blank(3),
        milestone: blank(10),
        proved: 0,
        count: 0,
        progress: blank(3),
        ci: blank(6),
        ciState: undefined,
        isProved: false,
        href: "",
    })),
}

interface BodyProps {
    readonly props: ProjectsListData
    readonly view: ProjectsListView
    readonly isLoading: boolean
}

const METER_SEGMENTS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const

const segmentsOf = (count: number) => METER_SEGMENTS[Math.min(10, Math.max(0, count - 2))] ?? 2

/** One project as a list row with folder mark, repo, milestone, CI badge, and segmented meter. */
const rowOf = (row: ProjectRowView, progressLabel: string, isLoading: boolean): ListRowData => {
    return {
        id: row.id,
        title: row.name,
        description: [row.kindLabel, row.repo, row.milestone, row.ciState === undefined ? row.ci : ""].filter((part) => part.trim() !== "").join(" · "),
        leading: { icon: ProjectsGlyph },
        ...(row.ciState === undefined ? {} : { badges: [{ label: row.ci, state: row.ciState }] }),
        // In the trail, not `value`: a row with no badge keeps a value at its end, so the count would change place from row to row.
        meta: { text: row.progress },
        detail: (
            <Meter
                label={progressLabel}
                isLabelHidden
                value={row.proved}
                maxValue={Math.max(1, row.count)}
                segments={segmentsOf(row.count)}
                tone={row.isProved ? "affirmative" : "informative"}
                isLoading={isLoading}
            />
        ),
        ...(row.isProved ? { edgeTone: "success" as const } : {}),
        ...(row.href === "" ? {} : { href: row.href }),
    }
}

/** The ribbon of the learner's four figures, across the page. */
const Figures = (props: BodyProps) => {
    const { figures } = props.view
    const { labels } = props.props
    return (
        <Section
            kind="figures"
            ariaLabel={labels.ribbonLabel}
            isLoading={props.isLoading}
            items={[
                { id: "proved", term: labels.figures.proved, value: figures.proved },
                { id: "practising", term: labels.figures.practising, value: figures.practising },
                {
                    id: "milestones",
                    term: labels.figures.milestones,
                    value: figures.milestonesDone,
                    unit: `/${figures.milestonesTotal}`,
                },
                { id: "cv", term: labels.figures.cv, value: figures.cvLines },
            ]}
        />
    )
}

/** The projects as one flat list, one row each. */
const Projects = (props: BodyProps) => {
    const { labels } = props.props
    return (
        <Section
            kind="list"
            title={labels.listLabel}
            headingLevel={2}
            count={props.view.rows.length}
            isLoading={props.isLoading}
            items={props.view.rows.map((row) => rowOf(row, labels.progressLabel, props.isLoading))}
            empty={null}
        />
    )
}

/** What the command row needs: the page data and the words of its title. */
type AddRepoProps = { readonly props: ProjectsListData; readonly title: string }

/** The way to bring the next repository: the command that adds the `starci/` folder, closed below the list, its summary the command. */
const AddRepo = (props: AddRepoProps) => {
    const { labels, addCommand } = props.props
    return (
        <Accordion
            label={props.title}
            items={[
                {
                    id: "add",
                    title: props.title,
                    summary: addCommand,
                    content: (
                        <CopyField
                            label={labels.addCommandLabel}
                            description={labels.addText}
                            value={addCommand}
                            copyLabel={labels.copy}
                            copiedLabel={labels.copied}
                            copyErrorLabel={labels.copyFailed}
                        />
                    ),
                },
            ]}
        />
    )
}

/** What the empty page needs. */
type EmptyProps = { readonly props: ProjectsListData }

/** A learner who has no project yet: the words on the ground with the mark of the menu, the way to create one and the command. */
const Empty = (props: EmptyProps) => {
    const { labels } = props.props
    return (
        <Stack gap="region">
            <EmptyNotice
                frame="frameless"
                media={{ icon: ProjectsGlyph }}
                message={labels.emptyTitle}
                description={labels.emptyText}
                actionLabel={labels.create}
                actionHref={labels.createHref}
                actionEndArrow
            />
            <AddRepo props={props.props} title={labels.addCommandLabel} />
        </Stack>
    )
}

/** The settled list: what is wrong first, then the projects, the four figures and the command for the next repository. */
const Body = (props: BodyProps) => {
    const { labels } = props.props
    const alert = props.view.ciAlert
    if (props.view.rows.length === 0) return <Empty props={props.props} />
    return (
        <Stack gap="region">
            {alert === undefined ? null : (
                <Alert
                    tone="negative"
                    title={alert.title}
                    description={labels.ciFailedText}
                    action={{ label: alert.action, href: alert.href }}
                />
            )}
            <Projects {...props} />
            <Figures {...props} />
            <AddRepo props={props.props} title={labels.addTitle} />
        </Stack>
    )
}

/**
 * Draws the projects page of a subscriber in one column of reading width: the header with the create command, the red CI notice when a
 * signed run failed, one row per project, the four figures and the command that brings the next repository, closed. While the first read
 * runs the same tree is drawn over the placeholder; a read that failed keeps the title and says so once; no project at all draws the
 * page's own empty state, whose action is then the one create command.
 */
export const ProjectsListBase = (props: ProjectsListBaseProps) => {
    const { labels, slot } = props.props
    const view = "items" in slot ? slot.items : undefined
    const hasNoProject = view?.rows.length === 0
    const create = hasNoProject ? undefined : (
        <Button variant={view?.ciAlert === undefined ? "primary" : "border"} href={labels.createHref} endArrow>
            {labels.create}
        </Button>
    )
    return (
        <Page
            measure="reading"
            header={{
                breadcrumbs: "root",
                title: labels.pageTitle,
                description: labels.pageDescription,
                ...(create === undefined ? {} : { actions: create }),
            }}
        >
            {"isError" in slot ? (
                <EmptyNotice
                    scope="page"
                    isError
                    reason={slot.reason ?? "failed"}
                    message={props.props.slotLabels.error}
                    actionLabel={props.props.slotLabels.retry}
                    onAction={props.on.retry}
                />
            ) : (
                <SlotView
                    slot={slot}
                    placeholder={props.props.placeholder}
                    labels={props.props.slotLabels}
                    onRetry={props.on.retry}
                    render={(settled, isLoading) => <Body props={props.props} view={settled} isLoading={isLoading} />}
                />
            )}
        </Page>
    )
}
