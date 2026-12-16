import type { useTranslations } from "next-intl"
import { APP_ROUTES, reviewDeckPath } from "@/modules/routes"
import type { ReviewDeckSummaryView, ReviewQueueItemView } from "@/modules/types"
import type { useQueryReviewStatsSwr, useQueryReviewTodaySwr } from "@/hooks/swr"
import type {
    ReviewHubHeader,
    ReviewHubLabels,
    ReviewHubRow,
    ReviewHubState,
    ReviewHubView,
} from "./useReviewHubScreen"
import type { ReviewDecksLabels } from "./useReviewDecksScreen"

type HubTranslator = ReturnType<typeof useTranslations<"app.review.hub">>
type DecksTranslator = ReturnType<typeof useTranslations<"app.review.decks">>
type TodayData = NonNullable<ReturnType<typeof useQueryReviewTodaySwr>["data"]>
type StatsData = ReturnType<typeof useQueryReviewStatsSwr>["data"]

const daysLateOf = (dueOn: string, today: string): number =>
    Math.max(1, Math.round((Date.parse(today) - Date.parse(dueOn)) / 86_400_000))

const rowToneOf = (late: boolean, status: string): ReviewHubRow["tone"] => {
    if (late) return "warning"
    if (status === "new") return "accent"
    return "neutral"
}

const hubRowOf = (item: ReviewQueueItemView, date: string, t: HubTranslator): ReviewHubRow => {
    const late = item.status !== "new" && item.dueOn < date
    let badge = t("badgeDue")
    if (item.status === "new") badge = t("badgeNew")
    else if (late) badge = t("badgeLate", { days: daysLateOf(item.dueOn, date) })
    return {
        id: item.itemId,
        title: item.question,
        description:
            item.source === "retrieval"
                ? t("fromLesson", { title: item.lessonTitle ?? "" })
                : t("fromDeck", { title: item.deckTitle ?? "" }),
        badge,
        tone: rowToneOf(late, item.status),
    }
}

/** Inputs used to construct the review hub daily summary view. */
export type HubViewInput = {
    readonly data: TodayData
    readonly mine: ReadonlyArray<ReviewDeckSummaryView>
    readonly hasDecks: boolean
    readonly current: number
    readonly stats: StatsData
    readonly t: HubTranslator
}

/** Builds the review hub daily summary view from today's queue, decks, and stats. */
export const reviewHubViewOf = (input: HubViewInput): ReviewHubView => {
    const { data, mine, hasDecks, current, stats, t } = input
    const isDone = data.goal.done >= data.goal.daily && data.due === 0
    let state: ReviewHubState = "due"
    if (data.items.length === 0 && mine.length === 0 && hasDecks) state = "first"
    else if (data.items.length === 0) state = isDone ? "done" : "nothing"
    return {
        state,
        figures: [
            { id: "due", term: t("figureDue"), value: `${data.due}` },
            { id: "new", term: t("figureNew"), value: `${data.newAvailable}` },
            { id: "done", term: t("figureDone"), value: `${data.goal.done}/${data.goal.daily}` },
        ],
        rows: data.items.slice(0, 5).map((item) => hubRowOf(item, data.date, t)),
        total: data.items.length,
        moreLine: t("listMore", { count: data.items.length }),
        goalDaily: data.goal.daily,
        goalLine: t("goalLine", { done: data.goal.done, daily: data.goal.daily }),
        goalPercent: data.goal.daily === 0 ? 0 : Math.min(100, Math.round((data.goal.done / data.goal.daily) * 100)),
        streakLine: t("streakLine", { days: current }),
        decks: mine.map((deck) => ({
            id: deck.deckId,
            title: deck.title,
            description: t("deckCards", { count: deck.cardCount }),
            href: reviewDeckPath(deck.deckId),
        })),
        bars:
            stats === undefined
                ? []
                : stats.recallRateByReview.map((each) => ({
                      id: `n-${each.n}`,
                      label: t("recallStep", { n: each.n }),
                      value: Math.round(each.rate * 100),
                      valueLabel: `${Math.round(each.rate * 100)}%`,
                  })),
    }
}

const stateLeadOf = (state: ReviewHubState, today: TodayData, t: HubTranslator): string => {
    if (state === "first") return t("metaNoDecks")
    if (state === "due") return t("metaDue", { due: today.due, overdue: today.overdue })
    if (state === "done") return t("metaDone", { done: today.goal.done, daily: today.goal.daily })
    return t("metaNothing")
}

/** Builds the review hub header title, metadata summary, and primary CTA. */
export const reviewHubHeaderOf = (
    view: ReviewHubView | undefined,
    today: TodayData | undefined,
    current: number,
    t: HubTranslator,
): ReviewHubHeader => {
    const title = t("pageTitle")
    if (view === undefined || today === undefined) return { title, meta: t("metaFree"), primary: null }
    const facts = [
        stateLeadOf(view.state, today, t),
        view.state === "due" || view.state === "first" ? t("metaGoal", { daily: today.goal.daily }) : "",
        view.state === "first" ? "" : t("metaStreak", { days: current }),
        t("metaFree"),
    ].filter((part) => part !== "")
    const meta = facts.join(" · ")
    if (view.state === "due") {
        return {
            title,
            meta,
            primary: { label: t("start", { count: today.items.length }), href: APP_ROUTES.reviewSession, intent: "commit" },
        }
    }
    if (view.state === "done") {
        const primary =
            today.newAvailable > 0
                ? { label: t("startNew", { count: Math.min(5, today.newAvailable) }), href: APP_ROUTES.reviewSession, intent: "neutral" as const }
                : null
        return { title, meta, primary }
    }
    return {
        title,
        meta,
        primary: {
            label: view.state === "first" ? t("pickFirst") : t("pickDeck"),
            href: APP_ROUTES.reviewDecks,
            intent: "commit",
        },
    }
}

/** Resolves all translated labels for the review hub screen. */
export const reviewHubLabelsOf = (t: HubTranslator): ReviewHubLabels => ({
    figuresLabel: t("figuresLabel"),
    listTitle: t("listTitle"),
    listLabel: t("listLabel"),
    doneTitle: t("doneTitle"),
    doneBody: t("doneBody"),
    nothingTitle: t("nothingTitle"),
    nothingBody: t("nothingBody"),
    nothingAction: t("nothingAction"),
    recallTitle: t("recallTitle"),
    recallLabel: t("recallLabel"),
    recallNote: t("recallNote"),
    recallEmpty: t("recallEmpty"),
    goalTitle: t("goalTitle"),
    goalChange: t("goalChange"),
    decksTitle: t("decksTitle"),
    decksManage: t("decksManage"),
    decksEmpty: t("decksEmpty"),
    decksAddFirst: t("decksAddFirst"),
    howTitle: t("howTitle"),
    howBody: t("howBody"),
    goalFirstTitle: t("goalFirstTitle"),
    goalFirstNote: t("goalFirstNote"),
    dialogTitle: t("dialogTitle"),
    dialogBody: t("dialogBody"),
    dialogCancel: t("dialogCancel"),
    dialogSave: t("dialogSave"),
    dialogOther: t("dialogOther"),
    dialogOtherLabel: t("dialogOtherLabel"),
    goalOptionsLabel: t("goalOptionsLabel"),
    errorText: t("errorText"),
    saveFailed: t("saveFailed"),
    recallError: t("recallError"),
})

/** Resolves all translated labels for the review decks screen. */
export const reviewDecksLabelsOf = (t: DecksTranslator): ReviewDecksLabels => ({
    breadcrumbs: t("breadcrumbs"),
    root: t("root"),
    listTitle: t("listTitle"),
    filterLabel: t("filterLabel"),
    trackLabel: t("trackLabel"),
    scrollPrevious: t("scrollPrevious"),
    scrollNext: t("scrollNext"),
    add: t("add"),
    added: t("added"),
    remove: t("remove"),
    undo: t("undo"),
    emptyAdded: t("emptyAdded"),
    emptyAddedText: t("emptyAddedText"),
    emptyAddedAction: t("emptyAddedAction"),
    errorText: t("errorText"),
    noMatch: t("noMatch"),
})
