"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import type { ReviewItemView, ReviewQueueView } from "@/hooks/swr"
import { reviewItemPath } from "@/modules/routes"
import type { ReviewPreviewView, ReviewQueueScreenView } from "@/modules/types"
import { crumbOf, itemNameOf, itemShortNameOf, plainLineOf, slaToneOf, runStateOf } from "./experience.shared"
import {
    daysUntil,
    reviewerRowsOf,
    type AppointedReviewers,
    reviewAnswersOf,
    type ReviewQueueContext as ReviewAnswerContext,
} from "@/hooks/reviewQueue"
import { useExperienceReviewWords, type ExperienceReviewWords } from "./useExperienceReviewWords"

/** One queue row of the read. */
type QueueItem = ReviewQueueView["items"][number]

/** What the mapping of the read needs. */
type ReviewQueueContext = ReviewAnswerContext & {
    readonly words: ExperienceReviewWords
    readonly isTeacher: boolean
    /** The reader's language: an item is named by its line in it. */
    readonly locale: string
    /** The formatter the dates are written with; it counts the days to a deadline too. */
    readonly format: ReturnType<typeof useFormatter>
}

/** The heading of one item's page. */
export type ReviewItemHeaderView = {
    readonly title: string
    /** The last crumb of the trail: the short name, cut with an ellipsis so it fits a phone. */
    readonly crumb: string
    readonly meta: string
}

/** The preview of one item, with its history when the item page read it. */
const previewOf = (
    item: QueueItem,
    history: ReviewItemView["history"],
    context: ReviewQueueContext,
): ReviewPreviewView => {
    const { t, words } = context
    const { vi, en } = item.line ?? item.draftLine ?? { vi: "", en: "" }
    const [first, second] = context.locale === "en" ? [en, vi] : [vi, en]
    return {
        itemId: item.itemId,
        part: words.part(item.part),
        who: item.learnerHandle,
        state: words.state(item.state),
        runState: runStateOf(item.state),
        line: plainLineOf(first),
        otherLine: plainLineOf(second),
        due: dueOf(item, context),
        evidence: item.evidence.map((evidence, index) => ({
            id: `${evidence.ref}-${index}`,
            label: words.evidence(evidence.kind),
        })),
        criteria: (item.grade?.criteria ?? []).map((criterion, index) => ({
            id: `${index}`,
            criterion: criterion.criterion,
            level: `${criterion.level}/2`,
            tone: criterion.level >= 2 ? ("success" as const) : ("warning" as const),
        })),
        defense: item.defenseQuestions,
        isOpen: item.state === "pending-review",
        canRevoke: context.isTeacher && item.state === "verified",
        ...reviewAnswersOf(item, history, context),
        history: history.map((row, index) => ({
            id: `${row.at}-${index}`,
            text: t("historyRow", {
                action: t(`action.${row.action}`),
                role: t(`actor.${row.actorRole}`),
                date: words.moment(row.at),
            }),
            note: row.note ?? undefined,
        })),
    }
}

/** The days left or overdue of an item waiting for a decision with a deadline, else undefined. */
const daysLeftOf = (item: QueueItem, context: ReviewQueueContext): string | undefined => {
    if (!item.dueAt || item.state !== "pending-review") return undefined
    const days = daysUntil(item.dueAt, Date.now(), context.format)
    return days < 0 ? context.t("overdueBy", { days: -days }) : context.t("dueIn", { days })
}

/** The words of the SLA badge: the days left or overdue when the item has a deadline, else the SLA bucket. */
const slaLabelOf = (item: QueueItem, context: ReviewQueueContext): string =>
    daysLeftOf(item, context) ?? context.t(`sla.${item.sla}`)

/** The deadline line of the item card while the item waits: the date with the days left or overdue. A decided item has no deadline any more. */
const dueOf = (item: QueueItem, context: ReviewQueueContext): string | undefined => {
    if (!item.dueAt) return undefined
    const left = daysLeftOf(item, context)
    return left === undefined
        ? undefined
        : context.t("dueAtWithDaysLeft", { date: context.words.date(item.dueAt), left })
}

/** The heading of one item's page: its short name, the crumb cut from it, and the part, learner and state under it. */
const itemHeaderOf = (item: QueueItem, context: ReviewQueueContext): ReviewItemHeaderView => ({
    title: itemShortNameOf(item, context.locale),
    crumb: crumbOf(itemShortNameOf(item, context.locale)),
    meta: context.t("itemMeta", {
        part: context.words.part(item.part),
        who: item.learnerHandle,
        state: context.words.state(item.state),
    }),
})

/** The queue as it is drawn: the filters (pending, and overdue and unassigned for the teacher) with their counts, the rows and the preview of the chosen row. */
const queueViewOf = (
    read: ReviewQueueView,
    selected: string | undefined,
    context: ReviewQueueContext,
): ReviewQueueScreenView => {
    const { t, words } = context
    const tabs = [
        { id: "pending", label: t("tabPending"), count: read.counts.pending },
        ...(context.isTeacher
            ? [
                  {
                      id: "overdue",
                      label: t("tabOverdue"),
                      count: read.counts.overdue,
                      isAttention: read.counts.overdue > 0,
                  },
                  { id: "unassigned", label: t("tabUnassigned"), count: read.counts.unassigned },
              ]
            : []),
    ]
    const current = read.items.find((item) => item.itemId === selected) ?? read.items[0]
    return {
        count: t("count", { count: read.items.length }),
        tabs,
        rows: read.items.map((item) => ({
            itemId: item.itemId,
            title: itemNameOf(item, context.locale),
            meta: [
                item.learnerHandle,
                words.part(item.part),
                item.grade?.result === "pass" ? t("aiPass") : t("aiFail"),
                ...(item.teacherOnly ? [t("teacherOnly")] : []),
            ].join(" · "),
            sla: slaLabelOf(item, context),
            slaTone: slaToneOf(item.sla),
            href: reviewItemPath(item.itemId),
            isSelected: item.itemId === current?.itemId,
        })),
        // The chosen filter says the state of every item in the queue, so the open one does not say it again.
        preview: current === undefined ? undefined : { ...previewOf(current, [], context), state: undefined },
        reviewers: undefined,
    }
}

/** The mappings of the review reads to what the queue and the item page draw, bound to the reader's words and role. */
export interface ReviewQueueViews {
    /** One item with its history. */
    readonly preview: (item: QueueItem, history: ReviewItemView["history"]) => ReviewPreviewView
    /** The queue with the preview of the chosen row. */
    readonly queue: (read: ReviewQueueView, selected: string | undefined) => ReviewQueueScreenView
    /** The heading of one item's page. */
    readonly itemHeader: (item: QueueItem) => ReviewItemHeaderView
    /** The line under the page title while something is overdue: how many wait and how many are late. */
    readonly pageMeta: (read: ReviewQueueView) => string | undefined
    /** The reviewer appointments of the Reviewers view. */
    readonly reviewers: (appointed: AppointedReviewers, tabs: ReviewQueueScreenView["tabs"]) => ReviewQueueScreenView
}

/** Binds the review mappings to the queue words and to whether the reader is the teacher. */
export const useReviewQueueViews = (isTeacher: boolean): ReviewQueueViews => {
    const t = useTranslations("app.experience.queue")
    const words = useExperienceReviewWords()
    const locale = useLocale()
    const format = useFormatter()
    const context: ReviewQueueContext = { t, words, isTeacher, locale, format }
    return {
        preview: (item, history) => previewOf(item, history, context),
        queue: (read, selected) => queueViewOf(read, selected, context),
        itemHeader: (item) => itemHeaderOf(item, context),
        pageMeta: (read) =>
            read.counts.overdue === 0
                ? undefined
                : t("pageMeta", { pending: read.counts.pending, overdue: read.counts.overdue }),
        reviewers: (appointed, tabs) => ({
            count: "",
            tabs,
            rows: [],
            preview: undefined,
            reviewers: reviewerRowsOf(appointed, t, words),
        }),
    }
}
