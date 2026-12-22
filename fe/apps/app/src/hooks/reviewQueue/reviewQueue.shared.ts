import type { useTranslations } from "next-intl"
import type { ReviewItemView, ReviewQueueView } from "@/hooks/swr"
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
