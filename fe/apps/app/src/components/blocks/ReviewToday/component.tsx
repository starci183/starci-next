import {
    Badge,
    Button,
    Cluster,
    Dialog,
    EmptyNotice,
    Grid,
    Link,
    NumberField,
    Page,
    Progress,
    Section,
    Select,
    Stack,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { BarChart } from "@starci/grammar/core/ext/recharts"
import { SlotView } from "@starci-next/ui"
import { APP_ROUTES } from "@/modules/routes"
import {
    slotFrameOf,
    type ReviewTodayBaseProps,
    type ReviewTodayPrimaryAction,
    type ReviewTodayScreenView,
} from "@/modules/types"

interface PieceProps {
    readonly screen: ReviewTodayBaseProps
    readonly view: ReviewTodayScreenView
    readonly isLoading: boolean
}

interface FirstProps {
    readonly screen: ReviewTodayBaseProps
    readonly isLoading: boolean
}

interface HeaderActionProps {
    readonly primary: ReviewTodayPrimaryAction
}

const HeaderAction = (props: HeaderActionProps) => (
    <Button variant={props.primary.intent === "commit" ? "primary" : "border"} href={props.primary.href}>
        {props.primary.label}
    </Button>
)

const Queue = (props: PieceProps) => {
    const { labels } = props.screen.props
    const { view } = props
    const rows: ReadonlyArray<ListRowData> = view.rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.description,
        badges: [{ label: row.badge, tone: row.tone }],
    }))
    if (view.state === "done" || view.state === "nothing") {
        const isDone = view.state === "done"
        return (
            <Section title={labels.listTitle} headingLevel={2} isLoading={props.isLoading}>
                <EmptyNotice
                    message={isDone ? labels.doneTitle : labels.nothingTitle}
                    description={isDone ? labels.doneBody : labels.nothingBody}
                    {...(isDone ? {} : { actionLabel: labels.nothingAction, actionHref: APP_ROUTES.essentials })}
                    frame="frameless"
                />
            </Section>
        )
    }
    return (
        <Section
            kind="list"
            title={labels.listTitle}
            headingLevel={2}
            count={view.total}
            isLoading={props.isLoading}
            items={rows}
            empty={labels.nothingTitle}
            caption={view.total > view.rows.length ? view.moreLine : labels.listLabel}
        />
    )
}

const Recall = (props: PieceProps) => {
    const { labels } = props.screen.props
    return (
        <Section title={labels.recallTitle} headingLevel={2} isLoading={props.isLoading}>
            <Stack gap="inline">
                <BarChart
                    ariaLabel={labels.recallLabel}
                    data={props.view.bars}
                    xKey="label"
                    yKey="value"
                    emptyLabel={labels.recallEmpty}
                    isLoading={props.isLoading}
                />
                <Text role="caption">{labels.recallNote}</Text>
            </Stack>
        </Section>
    )
}

const First = (props: FirstProps) => {
    const { labels, goalOptions, goalChoice } = props.screen.props
    return (
        <Stack gap="region">
            <Section title={labels.howTitle} headingLevel={2} isLoading={props.isLoading}>
                <Text as="p">{labels.howBody}</Text>
            </Section>
            <Section title={labels.goalFirstTitle} headingLevel={2} isLoading={props.isLoading}>
                <Stack gap="inline">
                    <Select
                        label={labels.goalOptionsLabel}
                        options={goalOptions.filter((option) => option.id !== "other")}
                        value={goalChoice}
                        onValueChange={(goal) => {
                            if (goal !== null) props.screen.on.quickGoal(goal)
                        }}
                    />
                    <Text role="caption">{labels.goalFirstNote}</Text>
                </Stack>
            </Section>
        </Stack>
    )
}

const Rail = (props: PieceProps) => {
    const { labels } = props.screen.props
    const { view } = props
    return (
        <Stack gap="region">
            {view.state === "first" ? null : (
                <Section title={labels.goalTitle} headingLevel={2} isLoading={props.isLoading}>
                    <Stack gap="inline">
                        <Cluster gap="identity" justify="between" align="center" wrap>
                            <Text role="label.item" isLoading={props.isLoading}>
                                {view.goalLine}
                            </Text>
                            <Button variant="border" onPress={props.screen.on.openGoal} isDisabled={props.isLoading}>
                                {labels.goalChange}
                            </Button>
                        </Cluster>
                        <Progress label={labels.goalTitle} value={view.goalPercent} isLoading={props.isLoading} />
                        <Text role="caption" isLoading={props.isLoading}>
                            {view.streakLine}
                        </Text>
                    </Stack>
                </Section>
            )}
            <Section
                kind="list"
                title={labels.decksTitle}
                headingLevel={2}
                count={view.decks.length}
                isLoading={props.isLoading}
                {...(view.decks.length === 0
                    ? {}
                    : {
                          action: (
                              <Link variant="head" href={props.screen.props.decksHref}>
                                  {labels.decksManage}
                              </Link>
                          ),
                      })}
                items={view.decks.map((deck) => ({
                    id: deck.id,
                    title: deck.title,
                    description: deck.description,
                    href: deck.href,
                }))}
                empty={
                    <EmptyNotice
                        message={labels.decksEmpty}
                        actionLabel={labels.decksAddFirst}
                        actionHref={props.screen.props.decksHref}
                        frame="frameless"
                    />
                }
            />
        </Stack>
    )
}

const GoalDialog = (props: ReviewTodayBaseProps) => {
    const { labels, goalOptions, goalChoice, goalCustom, isGoalOpen, isGoalSaving, isGoalFailed } = props.props
    return (
        <Dialog
            title={labels.dialogTitle}
            description={labels.dialogBody}
            isOpen={isGoalOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.closeGoal()
            }}
            footer={
                <>
                    <Button variant="border" onPress={props.on.closeGoal}>
                        {labels.dialogCancel}
                    </Button>
                    <Button variant="primary" isPending={isGoalSaving} onPress={props.on.saveGoal}>
                        {labels.dialogSave}
                    </Button>
                </>
            }
        >
            <Stack gap="row">
                <Select
                    label={labels.goalOptionsLabel}
                    options={goalOptions}
                    value={goalChoice}
                    onValueChange={(goal) => {
                        if (goal !== null) props.on.chooseGoal(goal)
                    }}
                />
                {goalChoice === "other" ? (
                    <NumberField
                        label={labels.dialogOtherLabel}
                        value={goalCustom}
                        minValue={0}
                        maxValue={50}
                        onValueChange={props.on.setCustom}
                    />
                ) : null}
                {isGoalFailed ? <Badge tone="danger">{labels.saveFailed}</Badge> : null}
            </Stack>
        </Dialog>
    )
}

/** Draws Review today: header, figures strip, due cards list, recall chart, daily goal, and decks rail. */
export const ReviewTodayBase = (props: ReviewTodayBaseProps) => {
    const { header } = props.props
    const pageHeader: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        breadcrumbs: "root",
        meta: header.meta,
        ...(header.primary === null ? {} : { actions: <HeaderAction primary={header.primary} /> }),
    }
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page header={pageHeader} isLoading={isLoading}>
            <SlotView
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                errorDescription={props.props.labels.errorText}
                onRetry={props.on.retry}
                render={(view, loading) => {
                    const piece: PieceProps = { screen: props, view, isLoading: loading }
                    return (
                        <Stack gap="region">
                            {view.state === "first" ? null : (
                                <Section
                                    kind="figures"
                                    ariaLabel={props.props.labels.figuresLabel}
                                    isLoading={loading}
                                    items={view.figures.map((figure) => ({
                                        id: figure.id,
                                        term: figure.term,
                                        value: figure.value,
                                    }))}
                                />
                            )}
                            <Grid
                                kind="main-rail"
                                primary={
                                    view.state === "first" ? (
                                        <First screen={props} isLoading={loading} />
                                    ) : (
                                        <Stack gap="region">
                                            <Queue {...piece} />
                                            <Recall {...piece} />
                                        </Stack>
                                    )
                                }
                                rail={<Rail {...piece} />}
                            />
                            <GoalDialog {...props} />
                        </Stack>
                    )
                }}
            />
        </Page>
    )
}
