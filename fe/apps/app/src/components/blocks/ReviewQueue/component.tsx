import {
    Alert,
    AlertDialog,
    Button,
    EmptyNotice,
    Grid,
    Page,
    Section,
    Select,
    Stack,
    type PageHeaderContent,
} from "@starci/grammar/common"
import {
    AppointReviewerCard,
    AssignItemCard,
    ReviewPanel,
    SlotView,
    type AppointReviewerCardProps,
} from "@starci-next/ui"
import {
    slotFrameOf,
    type EndReviewerQuestion,
    type ReviewerRowView,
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

interface ReviewerListProps {
    readonly rows: ReadonlyArray<ReviewerRowView>
    readonly labels: ReviewQueueLabels
    readonly isLoading: boolean
    readonly appoint: AppointReviewerCardProps | undefined
    readonly on: ReviewQueueActions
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

/** True at the first filter while no filter holds an item: there is nothing to switch to. */
const isNothingToFilter = (props: QueueListProps) =>
    props.tab === FIRST_FILTER && props.view.tabs.every((each) => each.count === 0)

const QueueList = (props: QueueListProps) => (
    <Section
        kind="list"
        {...(props.isNamedByTabs
            ? { ariaLabel: props.labels.listLabel }
            : { title: props.labels.listLabel, headingLevel: 2 as const })}
        isLoading={props.isLoading}
        {...(props.view.tabs.length < 2 || isNothingToFilter(props)
            ? {}
            : {
                  filter: (
                      <Select
                          label={props.labels.tabsLabel}
                          isLabelHidden
                          appearance="compact"
                          value={props.tab}
                          onValueChange={(next) => props.on.selectTab(next ?? QUEUE_VIEW)}
                          options={props.view.tabs.map((each) => ({
                              id: each.id,
                              label: each.count === undefined ? each.label : `${each.label} (${each.count})`,
                          }))}
                      />
                  ),
              })}
        items={props.view.rows.map((row) => ({
            id: row.itemId,
            title: row.title,
            description: row.slaTone === "neutral" ? `${row.meta} · ${row.sla}` : row.meta,
            ...(row.slaTone === "neutral" ? {} : { badges: [{ label: row.sla, tone: row.slaTone }] }),
            onPress: () => props.on.preview(row.itemId),
            ...(row.isSelected ? { edgeTone: "accent" as const } : {}),
        }))}
        empty={queueEmptyOf(props.tab, props.labels, props.on)}
    />
)

/** The reviewers, named by the selected view tab. The command that appoints one is the page's, or the notice's while there is nobody. */
const ReviewerList = (props: ReviewerListProps) => (
    <Section
        kind="list"
        ariaLabel={props.labels.reviewersLabel}
        isLoading={props.isLoading}
        items={props.rows.map((row) => ({
            id: row.id,
            title: row.title,
            description: row.meta,
            control: (
                <Button variant="danger" onPress={() => props.on.askEndReviewer(row.id)}>
                    {props.labels.endReviewer}
                </Button>
            ),
        }))}
        empty={
            <EmptyNotice
                message={props.labels.reviewersEmpty}
                {...(props.appoint === undefined
                    ? {}
                    : { actionLabel: props.appoint.labels.title, onAction: props.appoint.on.open })}
            />
        }
    />
)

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
                        isLoading={props.isLoading}
                        labels={props.base.props.panelLabels}
                        decision={props.base.props.decision}
                        on={props.base.on}
                    />
                    {props.base.props.assign === undefined ? null : <AssignItemCard {...props.base.props.assign} />}
                </Stack>
            }
        />
    )

/** The last reviewer write, said above the list once its form is closed (ending an appointment has no form). */
const reviewerOutcomeOf = (appoint: AppointReviewerCardProps | undefined) =>
    appoint?.outcome === undefined || appoint.isOpen ? null : (
        <Alert tone={appoint.outcome.tone} title={appoint.outcome.text} />
    )

/** Asked before an appointment ends: the reviewer by name, and what becomes of their right and their open items. */
const EndReviewerDialog = (props: { readonly ending: EndReviewerQuestion }) => (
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
        <QueueGrid {...props} />
    ) : (
        <Stack gap="section">
            {reviewerOutcomeOf(props.base.props.appoint)}
            <ReviewerList
                rows={props.view.reviewers}
                labels={props.base.props.labels}
                isLoading={props.isLoading}
                appoint={props.base.props.appoint}
                on={props.base.on}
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
        <Page
            header={headerOf(props)}
            isLoading={isLoading}
            {...(props.props.tab === REVIEWERS_VIEW ? { measure: "reading" as const } : {})}
        >
            {"isForbidden" in props.props.slot ? (
                <EmptyNotice
                    scope="page"
                    isError
                    reason="forbidden"
                    message={props.props.slotLabels.forbidden}
                    actionLabel={props.props.exitLabel}
                    actionHref={props.props.exitHref}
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
