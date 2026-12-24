import {
    Alert,
    Button,
    Cluster,
    DescriptionList,
    EmptyNotice,
    Page,
    Section,
    Spinner,
    Stack,
    Text,
    type BreadcrumbItem,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { SlotView, TickGlyph } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type SlotLabels } from "@/modules/types"

/** The drawings of the checkout result: what the server says about the order, that it cannot be found, or that the reader must sign in to ask. */
export const CHECKOUT_RESULT_SHAPES = ["verifying", "active", "failed", "expired", "notFound", "signedOut"] as const
/** One drawing per member of {@link CHECKOUT_RESULT_SHAPES}. */
export type CheckoutResultShape = (typeof CHECKOUT_RESULT_SHAPES)[number]

/** One destination the result offers. */
export interface ResultAction {
    readonly label: string
    readonly href: string
}

/** One fact of the order the server reported (code, plan, amount, rail, the end of the term). */
export interface ResultFact {
    readonly id: string
    readonly term: string
    readonly description: string
}

/** What the settled read draws: the words, the order facts and the onward destinations of one drawing. */
export interface ResultView {
    readonly title: string
    readonly body: string
    /** The crumb of the order ("Order STARCI 8F2K41"), or undefined when no order is named. */
    readonly orderCrumb: string | undefined
    readonly facts: ReadonlyArray<ResultFact>
    readonly commit: ResultAction | undefined
    readonly neutral: ResultAction | undefined
}

/** A view of the same shape as a settled order: the skeleton draws the ready tree from it, and its words are never read. */
export const RESULT_PLACEHOLDER: ResultView = {
    title: "\u00a0".repeat(30),
    body: "\u00a0".repeat(60),
    orderCrumb: undefined,
    facts: ["code", "plan", "amount", "rail"].map((id) => ({
        id,
        term: "\u00a0".repeat(8),
        description: "\u00a0".repeat(20),
    })),
    commit: undefined,
    neutral: undefined,
}

/** Resolved view data for {@link CheckoutResultBase}. */
export interface CheckoutResultData {
    readonly pageTitle: string
    readonly factsLabel: string
    readonly trailLabel: string
    readonly plansLabel: string
    readonly plansHref: string
    readonly view: DataSlot<ResultView>
    readonly slotLabels: SlotLabels
}

/** Actions handled by {@link CheckoutResultBase}. */
export interface CheckoutResultHandlers {
    readonly retry: () => void
}

/** The shape, the one read as a slot and the retry the connected half supplies; atoms only. */
export interface CheckoutResultBaseProps {
    readonly shape: CheckoutResultShape
    readonly props: CheckoutResultData
    readonly on: CheckoutResultHandlers
}

/** Props for {@link ResultNotice}. */
interface ResultNoticeProps {
    readonly shape: CheckoutResultShape
    readonly view: ResultView
    readonly isLoading: boolean
}

/** What the settled body reads: the drawing, the view, whether it is the skeleton's and the name of the order facts. */
interface ResultBodyProps extends ResultNoticeProps {
    readonly factsLabel: string
}

/**
 * The state of the order, in the drawing its answer asks for: waiting turns, a paid order is the good news, a failed or overdue
 * one is bad news in content that was read, and an order that cannot be shown says why, with the way out inside the notice.
 */
const ResultNotice = (props: ResultNoticeProps) => {
    const { view, isLoading } = props
    const way = view.commit === undefined ? {} : { actionLabel: view.commit.label, actionHref: view.commit.href }
    switch (props.shape) {
        case "verifying":
            return (
                <Stack gap="inline">
                    <Cluster gap="identity" align="center">
                        <Spinner label={view.title} />
                        <Text role="label.item" isLoading={isLoading}>
                            {view.title}
                        </Text>
                    </Cluster>
                    <Text tone="muted" isLoading={isLoading}>
                        {view.body}
                    </Text>
                </Stack>
            )
        case "active":
            return view.commit === undefined ? (
                <EmptyNotice isAllClear message={view.title} description={view.body} />
            ) : (
                <EmptyNotice media={{ icon: TickGlyph }} message={view.title} description={view.body} {...way} />
            )
        case "failed":
            return <Alert tone="negative" title={view.title} description={view.body} />
        case "expired":
            return <Alert tone="cautionary" title={view.title} description={view.body} />
        case "notFound":
            return (
                <EmptyNotice
                    scope="page"
                    isError
                    reason="missing"
                    message={view.title}
                    description={view.body}
                    {...way}
                />
            )
        case "signedOut":
            return (
                <EmptyNotice
                    scope="page"
                    isError
                    reason="forbidden"
                    message={view.title}
                    description={view.body}
                    {...way}
                />
            )
    }
}

/** Whether the way out stands inside the notice itself, so the body draws no second button. */
const isActionInNotice = (shape: CheckoutResultShape): boolean =>
    shape === "active" || shape === "notFound" || shape === "signedOut"

const ResultActions = (props: Pick<ResultNoticeProps, "shape" | "view">) => {
    const { view } = props
    if (isActionInNotice(props.shape)) return null
    return (
        <Cluster gap="inline" wrap>
            {view.commit === undefined ? null : (
                <Button variant="primary" href={view.commit.href}>
                    {view.commit.label}
                </Button>
            )}
            {view.neutral === undefined ? null : (
                <Button variant="border" href={view.neutral.href}>
                    {view.neutral.label}
                </Button>
            )}
        </Cluster>
    )
}

const ResultBody = (props: ResultBodyProps) => (
    <Stack gap="section">
        <ResultNotice shape={props.shape} view={props.view} isLoading={props.isLoading} />
        <ResultActions shape={props.shape} view={props.view} />
        {props.view.facts.length > 0 ? (
            <Section ariaLabel={props.factsLabel} isLoading={props.isLoading}>
                <DescriptionList
                    isDivided
                    items={props.view.facts.map((fact) => ({
                        id: fact.id,
                        term: fact.term,
                        description: fact.description,
                    }))}
                    isLoading={props.isLoading}
                />
            </Section>
        ) : null}
    </Stack>
)

/** The band: the trail through Premium to the order and the page title; the notice says the state, the facts name the plan. */
const bandOf = (view: ResultView, props: CheckoutResultBaseProps): PageHeaderContent => {
    const items: ReadonlyArray<BreadcrumbItem> = [
        { id: "premium", label: props.props.plansLabel, href: props.props.plansHref },
        { id: "order", label: view.orderCrumb ?? props.props.pageTitle },
    ]
    return {
        breadcrumbs: { label: props.props.trailLabel, items },
        title: props.props.pageTitle,
    }
}

/**
 * Draws the checkout result: the page band names the order, the body is one reading column with the notice the
 * server's answer selects, one onward destination and the order facts. It never claims success on its own. The order read
 * renders through SlotView.
 */
export const CheckoutResultBase = (props: CheckoutResultBaseProps) => {
    const { isLoading, header } = slotFrameOf(props.props.view, RESULT_PLACEHOLDER, {
        header: (view) => bandOf(view, props),
        headerFallback: { title: props.props.pageTitle },
    })
    return (
        <Page measure="reading" header={header} isLoading={isLoading}>
            <SlotView<ResultView>
                scope="page"
                slot={props.props.view}
                placeholder={RESULT_PLACEHOLDER}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(view, loading) => (
                    <ResultBody
                        shape={props.shape}
                        view={view}
                        isLoading={loading}
                        factsLabel={props.props.factsLabel}
                    />
                )}
            />
        </Page>
    )
}
