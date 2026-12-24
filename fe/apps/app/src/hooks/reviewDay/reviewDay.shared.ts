import type { useTranslations } from "next-intl"
import type { useQueryReviewStatsSwr } from "@/hooks/swr"
import type { ReviewDeckSummaryView, ReviewTodayScreenView } from "@/modules/types"

/** What the two answers of the day are worded from. */
type ReviewDayInput = {
    readonly mine: ReadonlyArray<ReviewDeckSummaryView>
    readonly hasDecks: boolean
    readonly stats: ReturnType<typeof useQueryReviewStatsSwr>["data"]
    readonly isRecallFailed: boolean
    readonly t: ReturnType<typeof useTranslations<"app.review.hub">>
}

/** The same-shape day the skeleton draws while the first read runs. */
export const REVIEW_HUB_PLACEHOLDER: ReviewTodayScreenView = {
    state: "due",
    figures: [1, 2, 3].map((n) => ({ id: `placeholder-${n}`, term: "", value: "xx" })),
    rows: [1, 2, 3].map((n) => ({
        id: `placeholder-${n}`,
        title: "xxxxxxxxxxxxxxxxxxxxxxxx",
        description: "xxxxxxxxxxxxxxxx",
        badge: "xxxxxx",
        tone: "neutral",
    })),
    total: 3,
    moreLine: "xxxxxxxx",
    goalAnswer: "xxxxxxxxxxxxxxxx",
    decksAnswer: "xxxxxxxxxxxxxxxx",
    areDecksFailed: false,
    recallAnswer: "",
    isRecallFailed: false,
    bars: [1, 2, 3, 4].map((n) => ({ id: `placeholder-${n}`, label: "", value: 50, valueLabel: "" })),
}

type RecallBar = ReviewTodayScreenView["bars"][number]

/** What the closed recall row says: the first and the latest rate, or that there is not enough to draw. */
export const recallAnswerOf = (bars: ReadonlyArray<RecallBar>, input: ReviewDayInput): string => {
    const { stats, isRecallFailed, t } = input
    if (isRecallFailed) return t("unread")
    if (stats === undefined) return ""
    const steps = stats.recallRateByReview.map((each) => each.n)
    const first = bars[0]
    const last = bars.at(-1)
    if (first === undefined || last === undefined) return t("recallNone")
    if (bars.length === 1) return t("recallOne", { n: steps[0] ?? 1, rate: first.valueLabel })
    return t("recallSpan", {
        first: steps[0] ?? 1,
        firstRate: first.valueLabel,
        last: steps.at(-1) ?? 1,
        lastRate: last.valueLabel,
    })
}

/** The decks row: how many are added and the first names, or that none is. */
export const decksAnswerOf = (input: ReviewDayInput): string => {
    const { mine, hasDecks, t } = input
    if (!hasDecks) return ""
    if (mine.length === 0) return t("decksEmpty")
    return t("decksAnswer", { count: mine.length, names: mine.map((deck) => deck.title).join(", ") })
}
