import {
    Button,
    CopyField,
    EmptyNotice,
    Meter,
    Page,
    Section,
    Stack,
    type BadgeData,
    type ListRowData,
} from "@starci/grammar/common"
import { ArtImage, ProjectsGlyph, SlotView, areaArt } from "@starci-next/ui"
import type { DataSlot, SlotLabels } from "@/modules/types"

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/** One project as the list draws it, already in words. */
export type ProjectRowView = {
    readonly id: string
    readonly name: string
    readonly repo: string
    readonly kindLabel: string
    readonly isAgent: boolean
    readonly milestone: string
    readonly proved: number
    readonly count: number
    readonly progress: string
    readonly ci: string
    readonly ciTone: "success" | "warning" | "muted"
    readonly isProved: boolean
    readonly href: string
}

/** The four figures of the ribbon, as numbers. */
export type ProjectsFiguresView = {
    readonly proved: number
    readonly practising: number
    readonly milestonesDone: number
    readonly milestonesTotal: number
    readonly cvLines: number
}

/** The projects as they are drawn: the ribbon figures and the list rows, already in words. */
export type ProjectsListView = {
    readonly figures: ProjectsFiguresView
    readonly rows: ReadonlyArray<ProjectRowView>
}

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
        isAgent: false,
        milestone: blank(10),
        proved: 0,
        count: 0,
        progress: blank(3),
        ci: blank(6),
        ciTone: "muted",
        isProved: false,
        href: "",
    })),
}

/** The fixed words of the projects list. */
export type ProjectsListLabels = {
    readonly pageTitle: string
    readonly pageDescription: string
    readonly create: string
    readonly createHref: string
    readonly ribbonLabel: string
    readonly figures: {
        readonly proved: string
        readonly practising: string
        readonly milestones: string
        readonly cv: string
    }
    readonly listLabel: string
    readonly progressLabel: string
    readonly emptyTitle: string
    readonly emptyText: string
    readonly addTitle: string
    readonly addText: string
    /** The hidden name of the copyable command that adds the `starci/` folder. */
    readonly addCommandLabel: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
}

/** Props for {@link ProjectsListBase}. */
export type ProjectsListBaseProps = {
    readonly props: {
        readonly slot: DataSlot<ProjectsListView>
        readonly placeholder: ProjectsListView
        readonly slotLabels: SlotLabels
        readonly labels: ProjectsListLabels
        /** The command, run in the learner's repository, that adds the `starci/` folder (the first line of the new-project init). */
        readonly addCommand: string
        /** The public base of the statics, for the picture of the empty list. */
        readonly staticsBaseUrl: string
    }
    readonly on: { readonly retry: () => void }
}

/** What the body needs: the page props, the list and whether it is the skeleton. */
type BodyProps = {
    readonly props: ProjectsListBaseProps["props"]
    readonly view: ProjectsListView
    readonly isLoading: boolean
}

/** The meter of a project: one segment per concept (two to twelve), filled for each concept proved. */
const meterOf = (row: ProjectRowView, label: string, isLoading: boolean) => (
    <Meter
        label={label}
        isLabelHidden
        value={row.proved}
        maxValue={Math.max(1, row.count)}
        segments={Math.min(12, Math.max(2, row.count)) as 2}
        tone={row.isProved ? "affirmative" : "informative"}
        isLoading={isLoading}
    />
)

/**
 * One project as a list row: the folder mark, the name, the repository and the current milestone (the empty parts skipped), the kind
 * and the CI state as the two badges, the proved count as the row's value and the segmented meter under the copy. A fully proved
 * project takes the success edge.
 */
const rowOf = (row: ProjectRowView, progressLabel: string, isLoading: boolean): ListRowData => {
    const badges: readonly [BadgeData, BadgeData] = [
        { label: row.kindLabel, tone: "neutral" },
        { label: row.ci, tone: row.ciTone, isDot: true },
    ]
    return {
        id: row.id,
        title: row.name,
        description: [row.repo, row.milestone].filter((part) => part.trim() !== "").join(" · "),
        leading: { icon: ProjectsGlyph },
        badges,
        value: row.progress,
        detail: meterOf(row, progressLabel, isLoading),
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
                    unit: `/ ${figures.milestonesTotal}`,
                },
                { id: "cv", term: labels.figures.cv, value: figures.cvLines },
            ]}
        />
    )
}

/** The empty list: the picture of the area and the notice that leads to the first project. */
const Empty = (props: { readonly labels: ProjectsListLabels; readonly staticsBaseUrl: string }) => (
    <Stack gap="region">
        <ArtImage asset={areaArt("empty-projects")} base={props.staticsBaseUrl} />
        <EmptyNotice
            message={props.labels.emptyTitle}
            description={props.labels.emptyText}
            actionLabel={props.labels.create}
            actionHref={props.labels.createHref}
            frame="frameless"
        />
    </Stack>
)

/** The projects as one flat list, one row each; the empty list draws its picture and notice in place of the rows. */
const Projects = (props: BodyProps) => {
    const { labels, staticsBaseUrl } = props.props
    return (
        <Section
            kind="list"
            title={labels.listLabel}
            headingLevel={2}
            count={props.view.rows.length}
            isLoading={props.isLoading}
            items={props.view.rows.map((row) => rowOf(row, labels.progressLabel, props.isLoading))}
            empty={<Empty labels={labels} staticsBaseUrl={staticsBaseUrl} />}
        />
    )
}

/** The way to bring the next repository: the command that adds the `starci/` folder, ready to copy. */
const AddRepo = (props: BodyProps) => {
    const { labels } = props.props
    return (
        <Section title={labels.addTitle} headingLevel={2} caption={labels.addText} isLoading={props.isLoading}>
            <CopyField
                label={labels.addCommandLabel}
                isLabelHidden
                value={props.props.addCommand}
                copyLabel={labels.copy}
                copiedLabel={labels.copied}
                copyErrorLabel={labels.copyFailed}
                isLoading={props.isLoading}
            />
        </Section>
    )
}

/**
 * Draws the projects page of a subscriber in one column, as the harness hub is: the header with the create command, the ribbon of
 * four figures, one row per project and the command that brings the next repository. The read's state is drawn in place: the same
 * tree over the placeholder while the first read runs, the empty notice for none.
 */
export const ProjectsListBase = (props: ProjectsListBaseProps) => (
    <Page
        header={{
            breadcrumbs: "root",
            title: props.props.labels.pageTitle,
            description: props.props.labels.pageDescription,
            actions: (
                <Button variant="border" href={props.props.labels.createHref}>
                    {props.props.labels.create}
                </Button>
            ),
        }}
    >
        <SlotView
            slot={props.props.slot}
            placeholder={props.props.placeholder}
            labels={props.props.slotLabels}
            onRetry={props.on.retry}
            render={(view, isLoading) => (
                <Stack gap="region">
                    <Figures props={props.props} view={view} isLoading={isLoading} />
                    <Projects props={props.props} view={view} isLoading={isLoading} />
                    <AddRepo props={props.props} view={view} isLoading={isLoading} />
                </Stack>
            )}
        />
    </Page>
)
