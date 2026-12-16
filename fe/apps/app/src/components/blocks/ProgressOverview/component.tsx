import type { ReactNode } from "react"
import {
    Grid,
    Heading,
    Illustration,
    Page,
    Section,
    Stack,
    StaticsProvider,
    Text,
    Timeline,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import type {
    DataSlot,
    ProgressFigureView,
    ProgressLabels,
    ProgressListView,
    ProgressPageView,
    SlotLabels,
} from "@/modules/types"
import { ProgressBlockSection } from "./sections"

const placeholderFigures = (id: string): ReadonlyArray<ProgressFigureView> =>
    [1, 2, 3, 4].map((index) => ({ id: `${id}-${index}`, term: "", value: 0 }))

const placeholderList = (id: string): ProgressListView => ({
    id,
    title: "",
    rows: [1, 2].map((index) => ({ id: `${id}-${index}`, title: "", description: "" })),
    empty: "",
})

/** The fake progress with the geometry of a settled one. */
export const PROGRESS_PLACEHOLDER: ProgressPageView = {
    ribbon: placeholderFigures("ribbon"),
    harness: { lists: [placeholderList("harness-builds")] },
    projects: {
        figures: { title: "", items: placeholderFigures("projects") },
        lists: [placeholderList("projects")],
    },
    practice: {
        figures: { title: "", items: placeholderFigures("practice") },
        lists: [placeholderList("practice")],
    },
    review: { figures: { title: "", items: placeholderFigures("review") }, lists: [] },
    activity: [1, 2, 3].map((index) => ({
        id: `a${index}`,
        title: "",
        at: "2026-01-01T00:00:00.000Z",
        when: "",
    })),
    firstVisit: null,
    isFree: false,
}

interface ProgressOverviewData {
    readonly slot: DataSlot<ProgressPageView>
    readonly placeholder: ProgressPageView
    readonly slotLabels: SlotLabels
    readonly labels: ProgressLabels
    readonly staticsBaseUrl: string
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

const ActivitySection = (props: ViewSectionProps) => (
    <Section title={props.labels.activityTitle} headingLevel={2} isLoading={props.isLoading}>
        {props.view.activity.length === 0 ? (
            <Text tone="muted">{props.labels.activityEmpty}</Text>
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
        )}
    </Section>
)

const FirstVisit = (props: ViewSectionProps) => (
    <Grid
        kind="pair"
        leading={
            <Stack gap="region">
                <Stack gap="row">
                    <Heading level={2} scale="standard">
                        {props.labels.firstVisitTitle}
                    </Heading>
                    <Text as="p" tone="muted">
                        {props.labels.firstVisitText}
                    </Text>
                </Stack>
                <Section
                    kind="list"
                    ariaLabel={props.labels.firstVisitTitle}
                    isLoading={props.isLoading}
                    items={props.view.firstVisit ?? []}
                    empty={<Text tone="muted">{props.labels.unavailable}</Text>}
                />
            </Stack>
        }
        trailing={
            <Illustration
                staticsKey="illustrations/empty/hoc-first-visit.png"
                ratio="4:3"
                loading="eager"
                isLoading={props.isLoading}
            />
        }
    />
)

const Ready = (props: ReadyProps) => {
    if (props.view.firstVisit !== null) {
        return <FirstVisit view={props.view} labels={props.labels} isLoading={props.isLoading} />
    }
    const common = {
        unavailable: props.labels.unavailable,
        retry: props.labels.retry,
        onRetry: props.onRetry,
        isLoading: props.isLoading,
    }
    return (
        <Stack gap="region">
            <Section
                kind="figures"
                ariaLabel={props.labels.ribbonLabel}
                items={props.view.ribbon}
                isLoading={props.isLoading}
            />
            <ProgressBlockSection {...common} view={props.view.harness} title={props.labels.harnessTitle} />
            <ProgressBlockSection {...common} view={props.view.projects} title={props.labels.projectsTitle} />
            <ProgressBlockSection {...common} view={props.view.review} title={props.labels.reviewTitle} />
            <ProgressBlockSection {...common} view={props.view.practice} title={props.labels.practiceTitle} />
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

/** Draws Progress across the app: ribbon of figures, domain blocks, and recent activity rail. */
export const ProgressOverviewBase = (props: ProgressOverviewBaseProps) => {
    const labels = props.props.labels
    return (
        <SlotView<ProgressPageView, PageHeaderContent, ReactNode>
            slot={props.props.slot}
            placeholder={props.props.placeholder}
            labels={props.props.slotLabels}
            onRetry={props.on.retry}
            errorDescription={labels.pageErrorText}
            header={(view) => headerOf(labels, descriptionOf(labels, view))}
            headerFallback={headerOf(labels, undefined)}
            aside={(view, isLoading) =>
                view.firstVisit === null ? (
                    <ActivitySection view={view} labels={labels} isLoading={isLoading} />
                ) : null
            }
            asideFallback={null}
            render={(view, isLoading) => (
                <StaticsProvider baseUrl={props.props.staticsBaseUrl}>
                    <Ready view={view} labels={labels} onRetry={props.on.retry} isLoading={isLoading} />
                </StaticsProvider>
            )}
            frame={(parts) => (
                <Page header={parts.header} isLoading={parts.isLoading}>
                    {parts.aside === null ? (
                        parts.body
                    ) : (
                        <Grid kind="main-rail" primary={parts.body} rail={parts.aside} />
                    )}
                </Page>
            )}
        />
    )
}
