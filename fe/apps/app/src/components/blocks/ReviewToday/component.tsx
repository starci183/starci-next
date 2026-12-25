import {
    Accordion,
    Badge,
    Button,
    Dialog,
    EmptyNotice,
    Form,
    NumberField,
    Page,
    RadioGroup,
    Section,
    Stack,
    Text,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { BarChart } from "@starci/grammar/core/ext/recharts"
import { ReviewGlyph, SlotView } from "@starci-next/ui"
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
    <Button variant={props.primary.intent === "commit" ? "primary" : "border"} href={props.primary.href} endArrow>
        {props.primary.label}
    </Button>
)

/** What waits today: the next cards, or the good news that none does, or why there is nothing yet. */
const Queue = (props: PieceProps) => {
    const { labels } = props.screen.props
    const { view } = props
    if (view.state === "done" || view.state === "nothing") {
        return (
            <Section ariaLabel={labels.listTitle} isLoading={props.isLoading}>
                {view.state === "done" ? (
                    <EmptyNotice isAllClear message={labels.doneTitle} description={labels.doneBody} />
                ) : (
                    <EmptyNotice
                        media={{ icon: ReviewGlyph }}
                        message={labels.nothingTitle}
                        description={labels.nothingBody}
                        actionLabel={labels.nothingAction}
                        actionVariant="border"
                        actionHref={APP_ROUTES.essentials}
                        actionEndArrow
                    />
                )}
            </Section>
        )
    }
    const rows: ReadonlyArray<ListRowData> = view.rows.map((row) => ({
        id: row.id,
        title: row.title,
        description: row.tone === "warning" ? row.description : `${row.description} · ${row.badge}`,
        ...(row.tone === "warning" ? { badges: [{ label: row.badge, tone: row.tone }] } : {}),
    }))
    return (
        <Section
            kind="list"
            title={labels.listTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={rows}
            empty={labels.nothingTitle}
            caption={view.total > view.rows.length ? view.moreLine : labels.listLabel}
        />
    )
}

/** The first visit: how review works, and the one choice that is worth making before the first deck. */
const First = (props: FirstProps) => {
    const { labels, goalOptions, goalChoice, isGoalFailed } = props.screen.props
    return (
        <Stack gap="region">
            <Section title={labels.howTitle} headingLevel={2} isLoading={props.isLoading}>
                <Text as="p">{labels.howBody}</Text>
            </Section>
            <Section title={labels.goalFirstTitle} headingLevel={2} isLoading={props.isLoading}>
                <Stack gap="inline">
                    <RadioGroup
                        label={labels.goalOptionsLabel}
                        description={labels.goalFirstNote}
                        orientation="horizontal"
                        options={goalOptions
                            .filter((option) => option.id !== "other")
                            .map((option) => ({ value: option.id, label: option.label }))}
                        value={goalChoice}
                        onValueChange={props.screen.on.quickGoal}
                    />
                    {isGoalFailed ? <Badge tone="danger">{labels.saveFailed}</Badge> : null}
                </Stack>
            </Section>
        </Stack>
    )
}

/** The two values read often and changed rarely: the daily goal and the decks that feed the queue. */
const Mine = (props: PieceProps) => {
    const { labels, decksHref } = props.screen.props
    const { view } = props
    return (
        <Section
            kind="list"
            layout="settings"
            title={labels.mineTitle}
            headingLevel={2}
            isLoading={props.isLoading}
            items={[
                {
                    id: "goal",
                    title: labels.goalTitle,
                    description: view.goalAnswer,
                    action: { label: labels.goalChange, press: props.screen.on.openGoal },
                },
                view.areDecksFailed
                    ? {
                          id: "decks",
                          title: labels.decksTitle,
                          description: labels.unread,
                          action: { label: labels.retry, press: props.screen.on.retryDecks },
                      }
                    : {
                          id: "decks",
                          title: labels.decksTitle,
                          description: view.decksAnswer,
                          action: { label: labels.decksManage, href: decksHref, endArrow: true },
                      },
            ]}
            empty={null}
        />
    )
}

/** How much the learner remembers, review after review: support for the day, folded with its answer on the row. */
const Recall = (props: PieceProps) => {
    const { labels } = props.screen.props
    const { view } = props
    return (
        <Accordion
            label={labels.recallTitle}
            items={[
                {
                    id: "recall",
                    title: labels.recallTitle,
                    summary: view.recallAnswer,
                    content: view.isRecallFailed ? (
                        <EmptyNotice
                            isError
                            message={labels.recallError}
                            actionLabel={labels.retry}
                            onAction={props.screen.on.retryStats}
                        />
                    ) : (
                        <Stack gap="inline">
                            <BarChart
                                ariaLabel={labels.recallLabel}
                                data={view.bars}
                                xKey="label"
                                yKey="value"
                                emptyLabel={labels.recallEmpty}
                                isLoading={props.isLoading}
                            />
                            <Text role="caption">{labels.recallNote}</Text>
                        </Stack>
                    ),
                },
            ]}
        />
    )
}

/** The form the goal dialog's primary submits. */
const GOAL_FORM_ID = "review-goal-form"

const GoalDialog = (props: ReviewTodayBaseProps) => {
    const { labels, goalOptions, goalChoice, goalCustom, isGoalOpen, isGoalSaving, isGoalFailed } = props.props
    return (
        <Dialog
            title={labels.dialogTitle}
            description={labels.dialogBody}
            closeLabel={labels.dialogClose}
            isOpen={isGoalOpen}
            onOpenChange={(isOpen) => {
                if (!isOpen) props.on.closeGoal()
            }}
            footer={
                <>
                    <Button variant="border" onPress={props.on.closeGoal}>
                        {labels.dialogCancel}
                    </Button>
                    <Button type="submit" form={GOAL_FORM_ID} variant="primary" isPending={isGoalSaving}>
                        {labels.dialogSave}
                    </Button>
                </>
            }
        >
            <Form id={GOAL_FORM_ID} label={labels.dialogTitle} isPending={isGoalSaving} onSubmit={props.on.saveGoal}>
                <RadioGroup
                    label={labels.goalOptionsLabel}
                    orientation="horizontal"
                    options={goalOptions.map((option) => ({ value: option.id, label: option.label }))}
                    value={goalChoice}
                    onValueChange={props.on.chooseGoal}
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
            </Form>
        </Dialog>
    )
}

/** Draws Review today: header with the one command, the day's figures and cards, the goal and decks rows, then recall. */
export const ReviewTodayBase = (props: ReviewTodayBaseProps) => {
    const { header, labels } = props.props
    const pageHeader: PageHeaderContent = {
        title: header.title,
        titleScale: "standard",
        breadcrumbs: {
            label: labels.breadcrumbs,
            items: [
                { id: "learn", label: labels.crumbLearn, href: APP_ROUTES.home },
                { id: "review", label: header.title },
            ],
        },
        ...(header.meta === undefined ? {} : { meta: header.meta }),
        ...(header.primary === null ? {} : { actions: <HeaderAction primary={header.primary} /> }),
    }
    const { isLoading } = slotFrameOf(props.props.slot, props.props.placeholder)
    return (
        <Page header={pageHeader} measure="reading" isLoading={isLoading}>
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
                            {view.state === "first" ? (
                                <First screen={props} isLoading={loading} />
                            ) : (
                                <>
                                    <Section
                                        kind="figures"
                                        ariaLabel={props.props.labels.figuresLabel}
                                        isLoading={loading}
                                        items={view.figures.map((figure) => ({
                                            id: figure.id,
                                            term: figure.term,
                                            value: figure.value,
                                            ...(figure.unit === undefined ? {} : { unit: figure.unit }),
                                        }))}
                                    />
                                    <Queue {...piece} />
                                    <Mine {...piece} />
                                    <Recall {...piece} />
                                </>
                            )}
                            <GoalDialog {...props} />
                        </Stack>
                    )
                }}
            />
        </Page>
    )
}
