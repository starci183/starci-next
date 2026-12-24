import {
    Accordion,
    Alert,
    Badge,
    Button,
    DataTable,
    DescriptionList,
    Page,
    RadioGroup,
    Section,
    Stack,
    Text,
} from "@starci/grammar/common"
import { DoneIcon, LockIcon, PlanGlyph, SlotView } from "@starci-next/ui"
import type {
    ComparisonRow,
    FaqRow,
    PlanOption,
    PremiumPlansBaseProps,
    PremiumPlansLabels,
    PremiumPlansShape,
} from "@/modules/types"

export type {
    ComparisonRow,
    FaqRow,
    PlanOption,
    PremiumPlansBaseProps,
    PremiumPlansLabels,
    PremiumPlansShape,
} from "@/modules/types"

const SKELETON_NAME = " ".repeat(18)
const SKELETON_PRICE = "\u00a0".repeat(12)
const SKELETON_NOTE = " ".repeat(30)

/** Two offers of the same shape as the read: the skeleton draws the ready tree from them. */
export const PLANS_PLACEHOLDER: ReadonlyArray<PlanOption> = [
    { id: "placeholder-a", name: SKELETON_NAME, priceText: SKELETON_PRICE, note: SKELETON_NOTE, tag: undefined },
    { id: "placeholder-b", name: SKELETON_NAME, priceText: SKELETON_PRICE, note: SKELETON_NOTE, tag: undefined },
]

/** The free column holds one sentence (what a locked area keeps open), so it wraps inside a fixed width instead of widening the table on a phone. */
const FREE_COLUMN_PX = 128

interface MarkProps {
    readonly value: string
    readonly lockedText?: string | undefined
    readonly labels: PremiumPlansLabels
}

interface CommitProps {
    readonly isLoading: boolean
    readonly shape: PremiumPlansShape
    readonly isStarting: boolean
    readonly isStartAvailable: boolean
    readonly priceText: string
    readonly labels: PremiumPlansLabels
    readonly onStart: () => void
    readonly onSignIn: () => void
}

interface ChoicesProps extends PremiumPlansBaseProps {
    readonly plans: ReadonlyArray<PlanOption>
    readonly isLoading: boolean
}

interface ComparisonProps {
    readonly comparison: ReadonlyArray<ComparisonRow>
    readonly labels: PremiumPlansLabels
}

interface FaqProps {
    readonly faq: ReadonlyArray<FaqRow>
    readonly title: string
}

const Mark = (props: MarkProps) => {
    if (props.value === "yes")
        return <Text startContent={<DoneIcon label={props.labels.yes} />}>{props.labels.yes}</Text>
    if (props.value === "locked")
        return (
            <Text tone="muted" overflow="wrap" startContent={<LockIcon label={props.labels.locked} />}>
                {props.lockedText ?? props.labels.locked}
            </Text>
        )
    return <Text>{props.value}</Text>
}

const Commit = (props: CommitProps) => {
    if (props.shape === "signedOut")
        return (
            <Button variant="primary" width="fill" isLoading={props.isLoading} onPress={props.onSignIn}>
                {props.labels.signInLabel}
            </Button>
        )
    return (
        <Button
            variant="primary"
            width="fill"
            isLoading={props.isLoading}
            isPending={props.isStarting}
            onPress={props.onStart}
            isDisabled={!props.isStartAvailable}
            disabledReason={props.labels.startUnavailable}
        >
            {props.isStarting ? props.labels.startingLabel : `${props.labels.startLabel} ${props.priceText}`.trim()}
        </Button>
    )
}

const Choices = (props: ChoicesProps) => {
    const { labels } = props.props
    const chosen = props.plans.find((plan) => plan.id === props.props.selectedPlan) ?? props.plans[0]
    return (
        <Section title={labels.planLegend} headingLevel={2} isLoading={props.isLoading}>
            <Stack gap="inline">
                <RadioGroup
                    label={labels.planLegend}
                    isLabelHidden
                    appearance="rows"
                    isLoading={props.isLoading}
                    value={props.props.selectedPlan}
                    onValueChange={props.on.selectPlan}
                    options={props.plans.map((plan) => ({
                        value: plan.id,
                        label: (
                            <Stack gap="identity">
                                <Text role="label.item">{`${plan.name} · ${plan.priceText}`}</Text>
                                {plan.tag === undefined ? null : <Badge tone="success">{plan.tag}</Badge>}
                            </Stack>
                        ),
                        description: plan.note,
                    }))}
                />
                <DescriptionList
                    isLoading={props.isLoading}
                    items={[
                        { id: "pay", term: labels.payWithLabel, description: labels.payWithValue },
                        { id: "renew", term: labels.renewLabel, description: labels.renewValue },
                        {
                            id: "total",
                            term: labels.totalLabel,
                            // A node draws no bar of its own, so the text takes the loading flag itself.
                            description: (
                                <Text role="label.item" isLoading={props.isLoading}>
                                    {chosen?.priceText ?? ""}
                                </Text>
                            ),
                        },
                    ]}
                />
                <Text role="body" tone="muted">
                    {labels.payNote}
                </Text>
                <Commit
                    isLoading={props.isLoading}
                    shape={props.shape}
                    isStarting={props.props.isStarting}
                    isStartAvailable={props.props.isStartAvailable}
                    priceText={chosen?.priceText ?? ""}
                    labels={labels}
                    onStart={props.on.start}
                    onSignIn={props.on.signIn}
                />
            </Stack>
        </Section>
    )
}

const Comparison = (props: ComparisonProps) => {
    const { labels } = props
    return (
        <Section title={labels.compareTitle} headingLevel={2}>
            <DataTable<ComparisonRow>
                label={labels.compareLabel}
                phone="table"
                rows={props.comparison}
                emptyContent={null}
                columns={[
                    { id: "area", label: labels.areaColumn, isRowHeader: true },
                    { id: "free", label: labels.freeColumn, width: FREE_COLUMN_PX },
                    { id: "premium", label: labels.premiumColumn, width: "fit" },
                ]}
                renderCell={(row, columnId) => {
                    if (columnId === "free") return <Mark value={row.free} lockedText={row.freeText} labels={labels} />
                    if (columnId === "premium") return <Mark value={row.premium} labels={labels} />
                    return (
                        <Stack gap="identity">
                            <Text role="label.item" overflow="wrap">
                                {row.title}
                            </Text>
                            <Text role="body" tone="muted" overflow="wrap">
                                {row.text}
                            </Text>
                        </Stack>
                    )
                }}
            />
        </Section>
    )
}

const Faq = (props: FaqProps) => (
    <Section title={props.title} headingLevel={2}>
        <Accordion
            kind="faq"
            label={props.title}
            headingLevel={3}
            items={props.faq.map((row) => ({ id: row.id, title: row.question, content: <Text>{row.answer}</Text> }))}
        />
    </Section>
)

/** The reader's own plan could not be read: the row says so and reads it again. Paying stays possible. */
const EntitlementFailed = (props: PremiumPlansBaseProps) => {
    const { labels } = props.props
    return (
        <Section
            kind="list"
            layout="settings"
            ariaLabel={labels.currentPlanTitle}
            items={[
                {
                    id: "current",
                    title: labels.currentPlanTitle,
                    description: labels.currentPlanFailed,
                    action: { label: labels.retry, variant: "border", press: props.on.retryEntitlement },
                    actionPlacement: "end",
                },
            ]}
            empty={null}
        />
    )
}

/** Draws the Premium plans screen in one column: the plan in force, the offers and their payment, the comparison and the questions. */
export const PremiumPlansBase = (props: PremiumPlansBaseProps) => (
    <Page
        measure="reading"
        header={{
            breadcrumbs: "root",
            title: props.props.labels.title,
            ...(props.props.labels.meta === undefined ? {} : { meta: props.props.labels.meta }),
        }}
    >
        <Stack gap="region">
            {props.props.notice === undefined ? null : (
                <Alert
                    tone="informative"
                    title={props.props.notice.title}
                    description={props.props.notice.description}
                />
            )}
            {props.props.failureText === undefined ? null : (
                <Alert
                    tone="negative"
                    title={props.props.labels.failureTitle}
                    description={props.props.failureText}
                />
            )}
            {props.props.isEntitlementFailed ? <EntitlementFailed {...props} /> : null}
            <SlotView
                slot={props.props.plans}
                placeholder={PLANS_PLACEHOLDER}
                labels={props.props.slotLabels}
                emptyIconSource={PlanGlyph}
                onRetry={props.on.retry}
                render={(plans, isLoading) => <Choices {...props} plans={plans} isLoading={isLoading} />}
            />
            <Comparison comparison={props.props.comparison} labels={props.props.labels} />
            <Faq faq={props.props.faq} title={props.props.labels.faqTitle} />
        </Stack>
    </Page>
)
