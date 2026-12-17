import { Button, EmptyNotice, Grid, Page, Section, Stack, Tabs, type PageHeaderContent } from "@starci/grammar/common"
import {
    AppointReviewerCard,
    AssignItemCard,
    ReviewPanel,
    SlotView,
    type AppointReviewerCardProps,
    type AssignItemCardProps,
    type ReviewPanelActions,
    type ReviewPanelDecision,
} from "@starci-next/ui"
import {
    slotFrameOf,
    type DataSlot,
    type ReviewerRowView,
    type ReviewPanelLabels,
    type ReviewQueueScreenView,
    type SlotLabels,
} from "@/modules/types"

/** The queue SlotView hands the render while the first read loads. */
export const REVIEW_QUEUE_PLACEHOLDER: ReviewQueueScreenView = {
    count: "",
    tabs: [],
    rows: [],
    preview: undefined,
    reviewers: undefined,
}

/** The fixed words of the queue. */
export type ReviewQueueLabels = {
    readonly title: string
    readonly crumbLabel: string
    readonly crumbProfile: string
    readonly listLabel: string
    readonly tabsLabel: string
    readonly viewsLabel: string
    readonly queueView: string
    readonly reviewersLabel: string
    readonly empty: string
    readonly emptyTitle: string
    readonly emptyText: string
    readonly toReviewers: string
    readonly reviewersEmpty: string
    readonly preview: string
    readonly open: string
    readonly endReviewer: string
}

/** What the signer does on the queue. */
export type ReviewQueueActions = ReviewPanelActions & {
    readonly retry: () => void
    readonly selectTab: (tab: string) => void
    readonly preview: (itemId: string) => void
    readonly endReviewer: (reviewerId: string) => void
}

interface ReviewQueueData {
    readonly slot: DataSlot<ReviewQueueScreenView>
    readonly placeholder: ReviewQueueScreenView
    readonly slotLabels: SlotLabels
    readonly exitLabel: string
    readonly exitHref: string
    readonly meta: string | undefined
    readonly labels: ReviewQueueLabels
    readonly panelLabels: ReviewPanelLabels
    readonly tab: string
    readonly isTeacher: boolean
    readonly decision: ReviewPanelDecision
    readonly appoint: AppointReviewerCardProps | undefined
    readonly assign: AssignItemCardProps | undefined
}

/** Props for {@link ReviewQueueBase}. */
export type ReviewQueueBaseProps = {
    readonly props: ReviewQueueData
    readonly on: ReviewQueueActions
}

interface QueueListProps {
    readonly view: ReviewQueueScreenView
    readonly labels: ReviewQueueLabels
    readonly tab: string
    readonly on: ReviewQueueActions
    readonly isTeacher: boolean
    readonly isLoading: boolean
    readonly exitLabel: string
    readonly exitHref: string
}

interface ReviewerListProps {
    readonly rows: ReadonlyArray<ReviewerRowView>
    readonly labels: ReviewQueueLabels
    readonly isLoading: boolean
    readonly on: ReviewQueueActions
}

interface QueueBodyProps {
    readonly view: ReviewQueueScreenView
    readonly base: ReviewQueueBaseProps
    readonly isLoading: boolean
}

const QueueList = (props: QueueListProps) => (
    <Section
        kind="list"
        title={props.labels.listLabel}
        headingLevel={2}
        isLoading={props.isLoading}
        {...(props.view.rows.length === 0 ? {} : { fact: props.view.count })}
        {...(props.view.tabs.length < 2
            ? {}
            : {
                  filter: (
                      <Tabs
                          label={props.labels.tabsLabel}
                          kind="filter"
                          shape="pill"
                          items={props.view.tabs}
                          selectedKey={props.tab}
                          onSelect={props.on.selectTab}
                      />
                  ),
              })}
        items={props.view.rows.map((row) => ({
            id: row.itemId,
            title: row.title,
            description: row.meta,
            badges: [{ label: row.sla, tone: row.slaTone }],
            onPress: () => props.on.preview(row.itemId),
            ...(row.isSelected ? { edgeTone: "accent" as const } : {}),
        }))}
        empty={
            <EmptyNotice
                message={props.labels.emptyTitle}
                description={props.labels.emptyText}
                {...(props.isTeacher
                    ? {
                          actionLabel: props.labels.toReviewers,
                          onAction: () => props.on.selectTab(REVIEWERS_VIEW),
                      }
                    : { actionLabel: props.exitLabel, actionHref: props.exitHref })}
            />
        }
    />
)

const ReviewerList = (props: ReviewerListProps) => (
    <Section
        kind="list"
        title={props.labels.reviewersLabel}
        headingLevel={2}
        isLoading={props.isLoading}
        items={props.rows.map((row) => ({
            id: row.id,
            title: row.title,
            description: row.meta,
            control: (
                <Button variant="border" onPress={() => props.on.endReviewer(row.id)}>
                    {props.labels.endReviewer}
                </Button>
            ),
        }))}
        empty={props.labels.reviewersEmpty}
    />
)

const queueListOf = (props: QueueBodyProps) => (
    <QueueList
        view={props.view}
        labels={props.base.props.labels}
        tab={props.base.props.tab}
        on={props.base.on}
        isTeacher={props.base.props.isTeacher}
        isLoading={props.isLoading}
        exitLabel={props.base.props.exitLabel}
        exitHref={props.base.props.exitHref}
    />
)

const QueueGrid = (props: QueueBodyProps) =>
    props.view.rows.length === 0 ? (
        queueListOf(props)
    ) : (
        <Grid
            kind="main-rail"
            railPosition="leading"
            railWidth="wide"
            collapsedOrder="rail-first"
            rail={queueListOf(props)}
            primary={
                <Stack gap="section">
                    <ReviewPanel
                        item={props.view.preview}
                        labels={props.base.props.panelLabels}
                        decision={props.base.props.decision}
                        on={props.base.on}
                    />
                    {props.base.props.assign === undefined ? null : <AssignItemCard {...props.base.props.assign} />}
                </Stack>
            }
        />
    )

const QueueBody = (props: QueueBodyProps) => (
    <Stack gap="region">
        {props.view.reviewers === undefined ? <QueueGrid {...props} /> : null}
        {props.view.reviewers === undefined || props.base.props.appoint === undefined ? null : (
            <AppointReviewerCard {...props.base.props.appoint} />
        )}
        {props.view.reviewers === undefined ? null : (
            <ReviewerList
                rows={props.view.reviewers}
                labels={props.base.props.labels}
                isLoading={props.isLoading}
                on={props.base.on}
            />
        )}
    </Stack>
)

/** The view the teacher's Reviewers tab opens; every other tab key is a filter of the Queue view. */
export const REVIEWERS_VIEW = "reviewers"

/** The Queue view tab key, which opens the queue at its first filter. */
export const QUEUE_VIEW = "queue"

const headerOf = (props: ReviewQueueBaseProps): PageHeaderContent => ({
    title: props.props.labels.title,
    titleScale: "standard",
    breadcrumbs: {
        label: props.props.labels.crumbLabel,
        items: [
            { id: "profile", label: props.props.labels.crumbProfile, href: props.props.exitHref },
            { id: "queue", label: props.props.labels.title },
        ],
    },
    ...(props.props.meta === undefined ? {} : { meta: props.props.meta }),
    ...(props.props.isTeacher
        ? {
              tabs: {
                  label: props.props.labels.viewsLabel,
                  kind: "views" as const,
                  items: [
                      { id: QUEUE_VIEW, label: props.props.labels.queueView },
                      { id: REVIEWERS_VIEW, label: props.props.labels.reviewersLabel },
                  ],
                  selectedKey: props.props.tab === REVIEWERS_VIEW ? REVIEWERS_VIEW : QUEUE_VIEW,
                  onSelect: props.on.selectTab,
              },
          }
        : {}),
})

/** Draws Experience review: teacher view tabs, queue list with SLA badges, and review panel. */
export const ReviewQueueBase = (props: ReviewQueueBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page header={headerOf(props)} isLoading={isLoading}>
            <SlotView
                slot={props.props.slot}
                forbiddenAction={
                    <Stack gap="row" align="center">
                        <Button variant="border" href={props.props.exitHref}>
                            {props.props.exitLabel}
                        </Button>
                    </Stack>
                }
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(view, loading) => <QueueBody view={view} base={props} isLoading={loading} />}
            />
        </Page>
    )
}
