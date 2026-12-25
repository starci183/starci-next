import {
    Alert,
    AlertDialog,
    Button,
    EmptyNotice,
    Page,
    Pane,
    PaneGrid,
    PaneSection,
    Section,
    Stack,
    Tabs,
    type PageHeaderContent,
} from "@starci/grammar/common"
import {
    AppointReviewerCard,
    AssignItemCard,
    ReviewerList,
    ReviewQueueList,
    ReviewPanel,
    SlotView,
    type AppointReviewerCardProps,
} from "@starci-next/ui"
import {
    slotFrameOf,
    type EndReviewerQuestion,
    type ReviewQueueLabels,
    type ReviewQueueActions,
    type ReviewQueueData,
    type ReviewQueueScreenView,
} from "@/modules/types"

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
    readonly isLoading: boolean
    /** True where the page's view tabs already name the list, so it draws no heading of its own. */
    readonly isNamedByTabs: boolean
}

interface QueueBodyProps {
    readonly view: ReviewQueueScreenView
    readonly base: ReviewQueueBaseProps
    readonly isLoading: boolean
}

/** Nothing under the chosen filter: all clear when nobody waits, else one line and the way back to the pending items. */
const queueEmptyOf = (tab: string, labels: ReviewQueueLabels, on: ReviewQueueActions) =>
    tab === FIRST_FILTER ? (
        <EmptyNotice isAllClear message={labels.emptyTitle} description={labels.emptyText} />
    ) : (
        <EmptyNotice
            mark="none"
            message={labels.empty}
            actionLabel={labels.toPending}
            actionVariant="border"
            onAction={() => on.selectTab(QUEUE_VIEW)}
        />
    )

/** The status filter of the queue, or nothing where no filter holds an item or there is only one. */
const queueFilterOf = (view: ReviewQueueScreenView, tab: string, labels: ReviewQueueLabels, on: ReviewQueueActions) =>
    view.tabs.length < 2 || (tab === FIRST_FILTER && view.tabs.every((each) => each.count === 0))
        ? undefined
        : {
              kind: "filter" as const,
              label: labels.tabsLabel,
              items: view.tabs.map((each) => ({
                  id: each.id,
                  label: each.label,
                  ...(each.count === undefined ? {} : { count: each.count }),
              })),
              selectedKey: tab,
              onSelect: on.selectTab,
          }

/** The queue to pick from: a press opens the item beside the list. Under the teacher's page tabs the filter is in the header. */
const QueueList = (props: QueueListProps) => {
    const filter = props.isNamedByTabs ? undefined : queueFilterOf(props.view, props.tab, props.labels, props.on)
    return (
        <Section
            {...(props.isNamedByTabs
                ? { ariaLabel: props.labels.listLabel }
                : { title: props.labels.listLabel, headingLevel: 2 as const })}
            isLoading={props.isLoading}
            {...(filter === undefined ? {} : { filter: <Tabs {...filter} /> })}
        >
            <ReviewQueueList
                label={props.labels.listLabel}
                isLoading={props.isLoading}
                rows={props.view.rows}
                onPick={props.on.preview}
                emptyContent={queueEmptyOf(props.tab, props.labels, props.on)}
            />
        </Section>
    )
}

const queueListOf = (props: QueueBodyProps) => (
    <QueueList
        view={props.view}
        labels={props.base.props.labels}
        tab={props.base.props.tab}
        on={props.base.on}
        isLoading={props.isLoading}
        isNamedByTabs={props.base.props.isTeacher}
    />
)

/** The command an empty list of reviewers carries. */
const appointCommandOf = (appoint: AppointReviewerCardProps | undefined) =>
    appoint && { label: appoint.labels.title, open: appoint.on.open }

/** The last reviewer write, said above the list once its form is closed (ending an appointment has no form). */
const reviewerOutcomeOf = (appoint: AppointReviewerCardProps | undefined) =>
    appoint?.outcome === undefined || appoint.isOpen ? null : (
        <Alert tone={appoint.outcome.tone} title={appoint.outcome.text} />
    )

/** What the question before an appointment ends needs. */
interface EndReviewerDialogProps {
    readonly ending: EndReviewerQuestion
}

/** Asked before an appointment ends: the reviewer by name, and what becomes of their right and their open items. */
const EndReviewerDialog = (props: EndReviewerDialogProps) => (
    <AlertDialog
        title={props.ending.title}
        description={props.ending.text}
        tone="negative"
        confirmLabel={props.ending.confirm}
        cancelLabel={props.ending.keep}
        isOpen
        onOpenChange={(isOpen) => {
            if (!isOpen) props.ending.on.cancel()
        }}
        onConfirm={props.ending.on.confirm}
        onCancel={props.ending.on.cancel}
    />
)

const QueueBody = (props: QueueBodyProps) =>
    props.view.reviewers === undefined ? (
        queueListOf(props)
    ) : (
        <Stack gap="section">
            {reviewerOutcomeOf(props.base.props.appoint)}
            <ReviewerList
                rows={props.view.reviewers}
                labels={props.base.props.labels}
                isLoading={props.isLoading}
                appoint={appointCommandOf(props.base.props.appoint)}
                onAskEnd={props.base.on.askEndReviewer}
            />
            {props.base.props.appoint === undefined ? null : (
                <AppointReviewerCard {...props.base.props.appoint} hasTrigger={false} />
            )}
            {props.base.props.ending === undefined ? null : <EndReviewerDialog ending={props.base.props.ending} />}
        </Stack>
    )

/** The filter the queue opens at. */
export const FIRST_FILTER = "pending"

/** The view the teacher's Reviewers tab opens; every other tab key is a filter of the Queue view. */
export const REVIEWERS_VIEW = "reviewers"

/** The Queue view tab key, which opens the queue at its first filter. */
export const QUEUE_VIEW = "queue"

/** The Reviewers view's command at the head of the page; while nobody is appointed the empty notice owns it. */
const appointActionOf = ({ tab, slot, appoint }: ReviewQueueBaseProps["props"]) =>
    tab !== REVIEWERS_VIEW || !("items" in slot) || !slot.items.reviewers?.length
        ? undefined
        : appoint && (
              <Button variant="primary" onPress={appoint.on.open}>
                  {appoint.labels.title}
              </Button>
          )

/** The queue the status filter narrows: the read one, or the one standing in while it loads. None on the Reviewers view or a refused or failed read. */
const filteredViewOf = ({
    slot,
    placeholder,
    tab,
}: ReviewQueueBaseProps["props"]): ReviewQueueScreenView | undefined => {
    if (tab === REVIEWERS_VIEW) return undefined
    if ("isLoading" in slot) return placeholder
    return "items" in slot ? slot.items : undefined
}

/** The teacher's two views, and under them the status filter of the Queue view. */
const headerTabsOf = (props: ReviewQueueBaseProps) => {
    const { labels, tab } = props.props
    const views = {
        label: labels.viewsLabel,
        kind: "views" as const,
        items: [
            { id: QUEUE_VIEW, label: labels.queueView },
            { id: REVIEWERS_VIEW, label: labels.reviewersLabel },
        ],
        selectedKey: tab === REVIEWERS_VIEW ? REVIEWERS_VIEW : QUEUE_VIEW,
        onSelect: props.on.selectTab,
    }
    const view = filteredViewOf(props.props)
    const filter = view === undefined ? undefined : queueFilterOf(view, tab, labels, props.on)
    return filter === undefined ? ([views] as const) : ([views, filter] as const)
}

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
    actions: appointActionOf(props.props),
    ...(props.props.isTeacher ? { tabs: headerTabsOf(props) } : {}),
})

/** The Queue view while it works: the queue has items, or is being read. Undefined on the Reviewers view, an empty queue and a failed read. */
const workingViewOf = ({
    slot,
    placeholder,
    tab,
}: ReviewQueueBaseProps["props"]): ReviewQueueScreenView | undefined => {
    if (tab === REVIEWERS_VIEW) return undefined
    if ("isLoading" in slot) return placeholder
    return "items" in slot && slot.items.rows.length > 0 ? slot.items : undefined
}

/** Draws Experience review: teacher view tabs, then the working area (the queue bare at the side, the item it opens beside it), or the reviewers. */
export const ReviewQueueBase = (props: ReviewQueueBaseProps) => {
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    const working = workingViewOf(props.props)
    if (working !== undefined) {
        return (
            <Page chrome="panes" layout="workspace" header={headerOf(props)} isLoading={isLoading}>
                <PaneGrid
                    label={props.props.labels.title}
                    areas={{ base: ["queue", "item"], medium: ["queue item"] }}
                    columns={{ base: ["fill"], medium: ["list", "fill"] }}
                    rows={{ base: ["auto", "auto"], medium: ["fill"] }}
                >
                    <Pane area="queue" content="full" scroll label={props.props.labels.listLabel}>
                        <PaneSection>{queueListOf({ view: working, base: props, isLoading })}</PaneSection>
                    </Pane>
                    <Pane area="item" scroll label={props.props.labels.preview}>
                        <PaneSection gap="section">
                            <ReviewPanel
                                item={working.preview}
                                isLoading={isLoading}
                                labels={props.props.panelLabels}
                                decision={props.props.decision}
                                on={props.on}
                            />
                            {props.props.assign === undefined ? null : <AssignItemCard {...props.props.assign} />}
                        </PaneSection>
                    </Pane>
                </PaneGrid>
            </Page>
        )
    }
    return (
        <Page header={headerOf(props)} isLoading={isLoading} measure="reading">
            {"isForbidden" in props.props.slot ? (
                <EmptyNotice
                    scope="page"
                    isError
                    reason="forbidden"
                    message={props.props.slotLabels.forbidden}
                    actionLabel={props.props.exitLabel}
                    actionHref={props.props.exitHref}
                    actionEndArrow
                />
            ) : (
                <SlotView
                    slot={props.props.slot}
                    placeholder={props.props.placeholder}
                    labels={props.props.slotLabels}
                    onRetry={props.on.retry}
                    render={(view, loading) => <QueueBody view={view} base={props} isLoading={loading} />}
                />
            )}
        </Page>
    )
}
