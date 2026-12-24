import { Accordion, EmptyNotice, Page, Section, Stack, Timeline, type PageHeaderContent } from "@starci/grammar/common"
import { ProfileGlyph, ProgressBlockSection, SlotView } from "@starci-next/ui"
import {
    slotFrameOf,
    type DataSlot,
    type ProgressFigureView,
    type ProgressLabels,
    type ProgressListView,
    type ProgressPageView,
    type SlotLabels,
} from "@/modules/types"

const placeholderFigures = (id: string, count = 4): ReadonlyArray<ProgressFigureView> =>
    Array.from({ length: count }, (_, index) => index + 1).map((index) => ({
        id: `${id}-${index}`,
        term: "",
        value: 0,
    }))

const placeholderList = (id: string): ProgressListView => ({
    id,
    title: "",
    rows: [1, 2].map((index) => ({ id: `${id}-${index}`, title: "", description: "" })),
    empty: "",
})

/** The fake progress with the geometry of a settled one. */
export const PROGRESS_PLACEHOLDER: ProgressPageView = {
    ribbon: placeholderFigures("ribbon", 3),
    harness: { summary: "", lists: [placeholderList("harness-builds")] },
    projects: {
        summary: "",
        figures: { title: "", items: placeholderFigures("projects") },
        lists: [placeholderList("projects")],
    },
    practice: {
        summary: "",
        figures: { title: "", items: placeholderFigures("practice") },
        lists: [placeholderList("practice")],
    },
    review: { summary: "", figures: { title: "", items: placeholderFigures("review") }, lists: [] },
    activity: [1, 2, 3].map((index) => ({
        id: `a${index}`,
        title: "",
        at: "2026-01-01T00:00:00.000Z",
        when: "",
    })),
    activitySummary: "",
    waiting: null,
    firstVisit: null,
    isFree: false,
}

interface ProgressOverviewData {
    readonly slot: DataSlot<ProgressPageView>
    readonly placeholder: ProgressPageView
    readonly slotLabels: SlotLabels
    readonly labels: ProgressLabels
}

interface ProgressOverviewHandlers {
    readonly retry: () => void
}

/** Props for {@link ProgressOverviewBase}. */
export type ProgressOverviewBaseProps = {
    readonly props: ProgressOverviewData
    readonly on: ProgressOverviewHandlers
}

interface ViewSectionProps {
    readonly view: ProgressPageView
    readonly labels: ProgressLabels
    readonly isLoading: boolean
}

interface ReadyProps extends ViewSectionProps {
    readonly onRetry: () => void
}

/**
 * Nothing measured yet: the words, the primary way in, and the two other ways as rows. With no other way the notice is the whole
 * page, so it takes the page's size and place.
 */
const FirstVisit = (props: ViewSectionProps) => {
    const others = props.view.firstVisit ?? []
    const notice = {
        media: { icon: ProfileGlyph },
        message: props.labels.firstVisitTitle,
        description: props.labels.firstVisitText,
        actionLabel: props.labels.firstVisitAction,
        actionHref: props.labels.firstVisitHref,
        actionEndArrow: true,
    }
    return (
        <Stack gap="region">
            {others.length === 0 ? <EmptyNotice scope="page" {...notice} /> : <EmptyNotice {...notice} />}
            {others.length === 0 ? null : (
                <Section
                    kind="list"
                    title={props.labels.firstVisitOthers}
                    headingLevel={2}
                    isLoading={props.isLoading}
                    items={others}
                    empty={null}
                />
            )}
        </Stack>
    )
}

/** The cards due now, standing open on top with the page's one primary. */
const Waiting = (props: ViewSectionProps) =>
    props.view.waiting === null ? null : (
        <Section
            kind="list"
            layout="settings"
            title={props.labels.waitingTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            empty={null}
            items={[
                {
                    id: "review",
                    title: props.view.waiting.title,
                    ...(props.view.waiting.description === undefined
                        ? {}
                        : { description: props.view.waiting.description }),
                    action: { label: props.labels.waitingAction, variant: "primary", href: props.view.waiting.href },
                },
            ]}
        />
    )

/** The domains in their order, each with the title its row or its failure notice wears. */
const domainsOf = (view: ProgressPageView, labels: ProgressLabels) => [
    { id: "harness", title: labels.harnessTitle, block: view.harness },
    { id: "projects", title: labels.projectsTitle, block: view.projects },
    { id: "review", title: labels.reviewTitle, block: view.review },
    { id: "practice", title: labels.practiceTitle, block: view.practice },
]

/** One closed row per domain that answered, then the recent activity. */
const Details = (props: ViewSectionProps) => {
    const domains = domainsOf(props.view, props.labels).flatMap((domain) =>
        domain.block === null ? [] : [{ ...domain, block: domain.block }],
    )
    return (
        <Accordion
            label={props.labels.detailsLabel}
            allowsMultipleExpanded
            items={[
                ...domains.map((domain) => ({
                    id: domain.id,
                    title: domain.title,
                    summary: domain.block.summary,
                    content: <ProgressBlockSection view={domain.block} isLoading={props.isLoading} />,
                })),
                {
                    id: "activity",
                    title: props.labels.activityTitle,
                    summary: props.view.activitySummary,
                    content:
                        props.view.activity.length === 0 ? (
                            <EmptyNotice mark="none" message={props.labels.activityEmpty} />
                        ) : (
                            <Timeline
                                label={props.labels.activityLabel}
                                items={props.view.activity.map((entry) => ({
                                    id: entry.id,
                                    title: entry.title,
                                    dateTime: entry.at,
                                    timeLabel: entry.when,
                                }))}
                            />
                        ),
                },
            ]}
        />
    )
}

const Ready = (props: ReadyProps) => {
    if (props.view.firstVisit !== null) {
        return <FirstVisit view={props.view} labels={props.labels} isLoading={props.isLoading} />
    }
    const failed = domainsOf(props.view, props.labels).filter((domain) => domain.block === null)
    return (
        <Stack gap="region">
            <Waiting view={props.view} labels={props.labels} isLoading={props.isLoading} />
            {failed.map((domain) => (
                <Section key={domain.id} title={domain.title} headingLevel={2}>
                    <EmptyNotice
                        isError
                        message={props.labels.unavailable}
                        actionLabel={props.labels.retry}
                        onAction={props.onRetry}
                    />
                </Section>
            ))}
            <Section
                kind="figures"
                ariaLabel={props.labels.ribbonLabel}
                items={props.view.ribbon}
                isLoading={props.isLoading}
            />
            <Details view={props.view} labels={props.labels} isLoading={props.isLoading} />
        </Stack>
    )
}

const descriptionOf = (labels: ProgressLabels, view: ProgressPageView): string => {
    if (view.firstVisit !== null) return labels.descriptionFirst
    return view.isFree ? labels.descriptionFree : labels.description
}

const headerOf = (labels: ProgressLabels, description: string | undefined): PageHeaderContent => ({
    title: labels.title,
    titleScale: "standard",
    breadcrumbs: {
        label: labels.crumbLabel,
        items: [
            { id: "profile", label: labels.crumbProfile, href: labels.crumbHref },
            { id: "progress", label: labels.crumbSelf },
        ],
    },
    ...(description === undefined ? {} : { description }),
})

/** Draws Progress across the app: what waits, the ribbon of figures, then one closed row per domain and the recent activity. */
export const ProgressOverviewBase = (props: ProgressOverviewBaseProps) => {
    const labels = props.props.labels
    const { isLoading, header } = slotFrameOf(props.props.slot, props.props.placeholder, {
        header: (view: ProgressPageView) => headerOf(labels, descriptionOf(labels, view)),
        headerFallback: headerOf(labels, undefined),
    })
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            <SlotView<ProgressPageView>
                scope="page"
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                errorDescription={labels.pageErrorText}
                render={(view, loading) => (
                    <Ready view={view} labels={labels} onRetry={props.on.retry} isLoading={loading} />
                )}
            />
        </Page>
    )
}
