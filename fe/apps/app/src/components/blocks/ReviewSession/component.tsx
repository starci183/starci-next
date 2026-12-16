import { Button, Page, Progress, Stack, type PageHeaderContent } from "@starci/grammar/common"
import { ReviewItemCard, ReviewSummaryCard, SlotView } from "@starci-next/ui"
import {
    slotFrameOf,
    type DataSlot,
    type ReviewItemCommands,
    type ReviewSessionLabels,
    type ReviewSessionScreen,
    type SlotLabels,
} from "@/modules/types"

/** The fake item with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const REVIEW_SESSION_PLACEHOLDER: ReviewSessionScreen = {
    kind: "item",
    isRetrieval: false,
    sourceLine: "",
    kindLine: "",
    lessonLine: undefined,
    question: "",
    level: "",
    tags: [],
    cloze: [],
    note: "",
    isFlipping: false,
    issue: "none",
    back: undefined,
    isGrading: false,
    isGradeFailed: false,
    isConflict: false,
}

interface ReviewSessionData {
    readonly slot: DataSlot<ReviewSessionScreen>
    readonly placeholder: ReviewSessionScreen
    readonly slotLabels: SlotLabels
    readonly percent: number
    readonly labels: ReviewSessionLabels
    readonly todayHref: string
}

/** Props for {@link ReviewSessionBase}. */
export interface ReviewSessionBaseProps {
    readonly props: ReviewSessionData
    readonly on: ReviewItemCommands
}

interface BodyProps extends ReviewSessionBaseProps {
    readonly screen: ReviewSessionScreen
    readonly isLoading: boolean
}

interface ExitProps {
    readonly screen: ReviewSessionScreen
    readonly todayHref: string
    readonly label: string
}

const Body = (props: BodyProps) => {
    if (props.screen.kind === "summary") {
        return (
            <ReviewSummaryCard summary={props.screen} labels={props.props.labels} todayHref={props.props.todayHref} />
        )
    }
    return <ReviewItemCard item={props.screen} labels={props.props.labels} isLoading={props.isLoading} on={props.on} />
}

/** The header of the session: the title, the progress words and the way back to Review. */
const headerOf = (props: ReviewSessionBaseProps): PageHeaderContent => ({
    title: props.props.labels.pageTitle,
    titleScale: "standard",
    meta: props.props.labels.progressText,
    breadcrumbs: {
        label: props.props.labels.root,
        items: [
            { id: "review", label: props.props.labels.root, href: props.props.todayHref },
            { id: "session", label: props.props.labels.pageTitle },
        ],
    },
})

/** The way back to Review under a question, until the summary offers its own. */
const Exit = (props: ExitProps) =>
    props.screen.kind === "summary" ? null : (
        <Button variant="border" href={props.todayHref}>
            {props.label}
        </Button>
    )

/** The review session: progress, then one item at a time, or the summary. */
export const ReviewSessionBase = (props: ReviewSessionBaseProps) => {
    const { isLoading, header } = slotFrameOf(props.props.slot, props.props.placeholder, {
        header: () => headerOf(props),
        headerFallback: {
            ...headerOf(props),
            actions: (
                <Button variant="primary" href={props.props.labels.decksHref}>
                    {props.props.labels.emptyDecks}
                </Button>
            ),
        },
    })
    return (
        <Page header={header} measure="reading" isLoading={isLoading}>
            <SlotView<ReviewSessionScreen>
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                errorDescription={props.props.labels.saveFailedBody}
                emptyDescription={props.props.labels.emptyText}
                onRetry={props.on.retry}
                render={(screen, loading) => (
                    <Stack gap="region">
                        <Progress
                            label={props.props.labels.progressLabel}
                            value={props.props.percent}
                            isLoading={loading}
                        />
                        <Body {...props} screen={screen} isLoading={loading} />
                        <Exit screen={screen} todayHref={props.props.todayHref} label={props.props.labels.emptyBack} />
                    </Stack>
                )}
            />
        </Page>
    )
}
