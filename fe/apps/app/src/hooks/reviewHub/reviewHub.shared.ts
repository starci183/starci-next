import type { useTranslations } from "next-intl"
import { APP_ROUTES } from "@/modules/routes"
import type { ReviewDeckSummaryView, ReviewQueueItemView, ReviewTodayLabels } from "@/modules/types"
import type { useQueryReviewStatsSwr, useQueryReviewTodaySwr } from "@/hooks/swr"
import type { ReviewHubHeader, ReviewHubRow, ReviewHubState, ReviewHubView } from "./useReviewHubScreen"
import type { ReviewDecksLabels } from "./useReviewDecksScreen"
import { decksAnswerOf, recallAnswerOf } from "@/hooks/reviewDay"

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
    readonly areDecksFailed: boolean
    readonly current: number
    readonly stats: StatsData
    readonly isRecallFailed: boolean
    readonly t: HubTranslator
}

/** Builds the review hub daily summary view from today's queue, decks, and stats. */
export const reviewHubViewOf = (input: HubViewInput): ReviewHubView => {
    const { data, mine, hasDecks, areDecksFailed, current, stats, isRecallFailed, t } = input
    const isDone = data.goal.done >= data.goal.daily && data.due === 0
    let state: ReviewHubState = "due"
    if (data.items.length === 0 && mine.length === 0 && hasDecks) state = "first"
    else if (data.items.length === 0) state = isDone ? "done" : "nothing"
    const bars =
        stats === undefined
            ? []
            : stats.recallRateByReview.map((each) => ({
                  id: `n-${each.n}`,
                  label: t("recallStep", { n: each.n }),
                  value: Math.round(each.rate * 100),
                  valueLabel: `${Math.round(each.rate * 100)}%`,
              }))
    return {
        state,
        figures: [
            { id: "due", term: t("figureDue"), value: `${data.due}` },
            { id: "new", term: t("figureNew"), value: `${data.newAvailable}` },
            { id: "done", term: t("figureDone"), value: `${data.goal.done}`, unit: `/${data.goal.daily}` },
        ],
        rows: data.items.slice(0, 5).map((item) => hubRowOf(item, data.date, t)),
        total: data.items.length,
        moreLine: t("listMore", { count: data.items.length }),
        goalAnswer: t("goalAnswer", { daily: data.goal.daily, days: current }),
        decksAnswer: decksAnswerOf(input),
        areDecksFailed,
        recallAnswer: recallAnswerOf(bars, input),
        isRecallFailed,
        bars,
    }
}

/** The status sentence under the title. A finished or empty day has none: the figures and the notice below say it. */
const stateLeadOf = (state: ReviewHubState, today: TodayData, t: HubTranslator): string | undefined => {
    if (state === "first") return t("metaNoDecks")
    if (state === "due") return t("metaDue", { overdue: today.overdue })
    return undefined
}

/** Builds the review hub header title, metadata summary, and primary CTA. */
export const reviewHubHeaderOf = (
    view: ReviewHubView | undefined,
    today: TodayData | undefined,
    t: HubTranslator,
): ReviewHubHeader => {
    const title = t("pageTitle")
    if (view === undefined || today === undefined) return { title, meta: undefined, primary: null }
    const meta = stateLeadOf(view.state, today, t)
    if (view.state === "due") {
        return {
            title,
            meta,
            primary: {
                label: t("start", { count: today.items.length }),
                href: APP_ROUTES.reviewSession,
                intent: "commit",
            },
        }
    }
    if (view.state === "done") {
        const primary =
            today.newAvailable > 0
                ? {
                      label: t("startNew", { count: Math.min(5, today.newAvailable) }),
                      href: APP_ROUTES.reviewSession,
                      intent: "neutral" as const,
                  }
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
export const reviewHubLabelsOf = (t: HubTranslator): ReviewTodayLabels => ({
    breadcrumbs: t("breadcrumbs"),
    crumbLearn: t("crumbLearn"),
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
    mineTitle: t("mineTitle"),
    decksTitle: t("decksTitle"),
    decksManage: t("decksManage"),
    unread: t("unread"),
    retry: t("retry"),
    howTitle: t("howTitle"),
    howBody: t("howBody"),
    goalFirstTitle: t("goalFirstTitle"),
    goalFirstNote: t("goalFirstNote"),
    dialogTitle: t("dialogTitle"),
    dialogBody: t("dialogBody"),
    dialogCancel: t("dialogCancel"),
    dialogClose: t("dialogClose"),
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
    crumbLearn: t("crumbLearn"),
    root: t("root"),
    listTitle: t("listTitle"),
    filterLabel: t("filterLabel"),
    trackLabel: t("trackLabel"),
    scrollPrevious: t("scrollPrevious"),
    scrollNext: t("scrollNext"),
    add: t("add"),
    remove: t("remove"),
    emptyAdded: t("emptyAdded"),
    emptyAddedText: t("emptyAddedText"),
    emptyAddedAction: t("emptyAddedAction"),
    errorText: t("errorText"),
    noMatch: t("noMatch"),
    emptyText: t("emptyText"),
    clearFilters: t("clearFilters"),
})
