import type { useFormatter, useTranslations } from "next-intl"
import type { ExperienceReviewersView, ReviewerNamesView, ReviewItemView, ReviewQueueView } from "@/hooks/swr"
import type { ReviewPreviewView, ReviewQueueScreenView } from "@/modules/types"

/** The translator of the queue's namespace. */
type QueueTranslator = ReturnType<typeof useTranslations<"app.experience.queue">>

/** One queue row of the read. */
type QueueItem = ReviewQueueView["items"][number]

/** The words the answers need: an evidence kind named and a moment written. */
type ReviewAnswerWords = {
    readonly evidence: (kind: string) => string
    readonly moment: (iso: string) => string
}

/** What the folded answers of one item need. */
export type ReviewQueueContext = {
    readonly t: QueueTranslator
    readonly words: ReviewAnswerWords
}

/** The answers of the folded parts of one item. */
export type ReviewAnswers = Pick<
    ReviewPreviewView,
    "evidenceLine" | "gradeLine" | "gradeSummary" | "defenseSummary" | "historySummary"
>

/** The lines the folded parts of the panel answer with: the evidence, the grade and the counts. */
export const reviewAnswersOf = (
    item: QueueItem,
    history: ReviewItemView["history"],
    context: ReviewQueueContext,
): ReviewAnswers => {
    const { t, words } = context
    const criteria = item.grade?.criteria ?? []
    const weak = criteria.filter((criterion) => criterion.level < 2)
    const full = t("gradeFull", { full: criteria.length - weak.length, total: criteria.length })
    const last = history.at(-1)
    return {
        evidenceLine: [...new Set(item.evidence.map((evidence) => words.evidence(evidence.kind)))].join(", "),
        gradeLine:
            weak.length === 0 ? full : t("gradeWeak", { full, names: weak.map((each) => each.criterion).join(", ") }),
        gradeSummary: full,
        defenseSummary: t("defenseCount", { count: item.defenseQuestions.length }),
        historySummary:
            last === undefined ? "" : t("historyCount", { count: history.length, date: words.moment(last.at) }),
    }
}

const DAY_MS = 24 * 60 * 60 * 1000

/** The formatter of the reader: the one that writes the dates on the page, so it knows their time zone. */
type DayFormatter = Pick<ReturnType<typeof useFormatter>, "dateTime">

/** The calendar day an instant falls on for the reader, as the UTC midnight of that date. */
const calendarDayOf = (at: Date, format: DayFormatter): number =>
    Date.UTC(
        Number(format.dateTime(at, { year: "numeric" })),
        Number(format.dateTime(at, { month: "numeric" })) - 1,
        Number(format.dateTime(at, { day: "numeric" })),
    )

/**
 * Calendar days from now to the deadline, on the days the page writes, so the count never disagrees with the date beside it:
 * 0 on the day itself, 1 the day before however few hours are left, negative once the day has passed.
 */
export const daysUntil = (iso: string, now: number, format: DayFormatter): number =>
    (calendarDayOf(new Date(iso), format) - calendarDayOf(new Date(now), format)) / DAY_MS

/** The queue SlotView hands the render while the first read loads: the same shape as a queue with items. */
export const REVIEW_QUEUE_PLACEHOLDER: ReviewQueueScreenView = {
    count: "",
    tabs: [],
    rows: [1, 2, 3].map((n) => ({
        itemId: `placeholder-${n}`,
        title: "xxxxxxxxxxxxxxxxxxxxxxxx",
        meta: "xxxxxxxxxxxxxxxx",
        sla: "xxxxxx",
        slaTone: "neutral",
        href: "/",
        isSelected: false,
    })),
    preview: {
        itemId: "placeholder",
        part: "xxxxxx",
        who: "xxxxxx",
        state: "xxxxxx",
        runState: undefined,
        line: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        lineEn: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
        due: undefined,
        evidence: [{ id: "placeholder", label: "xxxxxx" }],
        criteria: [{ id: "placeholder", criterion: "xxxxxx", level: "xxxxxx", tone: "neutral" }],
        defense: ["xxxxxx"],
        isOpen: true,
        canRevoke: false,
        history: [],
        evidenceLine: "xxxxxxxxxxxx",
        gradeLine: "xxxxxxxxxxxx",
        gradeSummary: "",
        defenseSummary: "",
        historySummary: "",
    },
    reviewers: undefined,
}

/** The word a reviewer row needs: a part named. */
type ReviewerRowWords = {
    readonly part: (part: string) => string
}

/** The appointments with the names behind them. */
export type AppointedReviewers = {
    readonly rows: ExperienceReviewersView
    readonly names: ReviewerNamesView | undefined
}

/** The short code of an account: what tells two reviewers apart when their names cannot. */
const codeOf = (accountId: string): string => accountId.slice(-6).toUpperCase()

/** How one reviewer is said: the name, and the code line when the name alone does not tell who. */
export type ReviewerWords = {
    readonly name: string
    readonly code: string | undefined
    /** The name with its code in one line, for a choice that has no second line. */
    readonly choice: string
}

/**
 * The words of each reviewer account. A reviewer with no name is said to have none; that one, and two of one name, carry their
 * code. Without the names read (`names` undefined) the reviewer is said by the code, as nothing else is known.
 */
export const reviewerWordsOf = (
    accountIds: ReadonlyArray<string>,
    names: ReviewerNamesView | undefined,
    t: QueueTranslator,
): ((accountId: string) => ReviewerWords) => {
    const byId = new Map((names ?? []).map((row) => [row.accountId, row.displayName]))
    const heard = accountIds.map((id) => byId.get(id))
    return (accountId) => {
        const handle = codeOf(accountId)
        if (names === undefined) {
            const title = t("reviewerTitle", { handle })
            return { name: title, code: undefined, choice: title }
        }
        // An account the read left out does not stand: it is said by its code alone, never as a person without a name.
        if (!byId.has(accountId)) {
            const code = t("reviewerCode", { handle })
            return { name: code, code: undefined, choice: code }
        }
        const known = byId.get(accountId) ?? null
        const name = known ?? t("reviewerNoName")
        const isAlone = known !== null && heard.filter((each) => each === known).length === 1
        return {
            name,
            code: isAlone ? undefined : t("reviewerCode", { handle }),
            choice: isAlone ? name : t("reviewerChoice", { name, handle }),
        }
    }
}

/** One row per appointment: who, then the code when the name does not tell, the parts and the load. */
export const reviewerRowsOf = (
    { rows, names }: AppointedReviewers,
    t: QueueTranslator,
    words: ReviewerRowWords,
): NonNullable<ReviewQueueScreenView["reviewers"]> => {
    const reviewerOf = reviewerWordsOf(
        rows.map((row) => row.reviewerId),
        names,
        t,
    )
    return rows.map((row) => {
        const who = reviewerOf(row.reviewerId)
        const load = t("reviewerLine", {
            parts: row.parts.map((part) => words.part(part)).join(", "),
            open: row.openItems,
            capacity: row.capacity,
        })
        return { id: row.reviewerId, title: who.name, meta: who.code === undefined ? load : `${who.code} · ${load}` }
    })
}
