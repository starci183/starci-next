"use client"

import { useDocumentTitle } from "@/hooks/title"
import { slotOfSwr, useSlotLabels } from "@/hooks/slot"
import type { DataSlot, ReviewGradeButton, ReviewSessionLabels, ReviewSessionScreen, SlotLabels } from "@/modules/types"
import { itemScreenOf, summaryOf } from "./reviewView.shared"
import {
    useReviewCard,
    useReviewSession,
    sessionLabelsOf,
    useReviewWords,
    type ReviewCard,
    type ReviewSessionState,
    type ReviewWords,
} from "@/hooks/review"

/** What the connected session hands its pure half. */
export type ReviewSessionViewState = {
    readonly slot: DataSlot<ReviewSessionScreen>
    readonly slotLabels: SlotLabels
    readonly labels: ReviewSessionLabels
    readonly percent: number
    readonly setNote: (text: string) => void
    readonly pick: (n: number, choice: string) => void
    readonly flip: () => void
    readonly submitAnswer: () => void
    readonly grade: (grade: ReviewGradeButton["grade"]) => void
    readonly skip: () => void
    readonly retry: () => void
    readonly reload: () => void
}

/** A read that failed, with why (offline, gone, forbidden or failed). */
const failedSlotOf = (error: unknown): DataSlot<ReviewSessionScreen> =>
    slotOfSwr<ReviewSessionScreen>({ data: undefined, error, isLoading: false })

/** What the body of the session shows: the read states first, then the item, the locked notice or the summary. */
const slotOf = (
    session: ReviewSessionState,
    card: ReviewCard,
    words: ReviewWords,
    reviewCount: number,
): DataSlot<ReviewSessionScreen> => {
    if (session.today.error !== undefined) return failedSlotOf(session.today.error)
    if (session.data === undefined) return { isLoading: true }
    if (session.isDone) return session.total === 0 ? { isEmpty: true } : { items: summaryOf(session.tally, words) }
    if (card.item.error !== undefined) return failedSlotOf(card.item.error)
    return card.item.data === undefined
        ? { isLoading: true }
        : { items: itemScreenOf(card.item.data, card, reviewCount, words) }
}

const progressTextOf = (session: ReviewSessionState, words: ReviewWords): string => {
    // The summary already says how many cards are done, so the header says nothing more there.
    if (session.total === 0 || session.isDone) return ""
    const position = Math.min(session.step + 1, session.total)
    const minutes = Math.max(1, Math.ceil((session.total - session.step) / 2))
    return words.t("session.progress", { position, total: session.total, minutes })
}

/** Walks the queue of today: the session, the item on screen and the words of both. */
export const useReviewSessionView = (): ReviewSessionViewState => {
    const words = useReviewWords()
    const session = useReviewSession()
    const card = useReviewCard({ itemId: session.itemId, step: session.step, onGraded: session.onGraded })
    const slotLabels = useSlotLabels()(words.t("session.emptyTitle"), {
        title: words.t("session.loadFailedTitle"),
        text: words.t("session.loadFailedText"),
    })
    useDocumentTitle(words.t("session.pageTitle"))
    const progressText = progressTextOf(session, words)
    const reviewCount = session.data?.items.find((each) => each.itemId === session.itemId)?.reviewCount ?? 0
    return {
        slot: slotOf(session, card, words, reviewCount),
        slotLabels,
        labels: sessionLabelsOf(words, progressText),
        percent: session.total === 0 ? 0 : Math.round((Math.min(session.step, session.total) / session.total) * 100),
        setNote: card.setNote,
        pick: card.pick,
        flip: card.flip,
        submitAnswer: card.submitAnswer,
        grade: card.gradeAction.grade,
        skip: session.onSkip,
        reload: card.reloadCard,
        retry: () => {
            if (card.item.error !== undefined) void card.item.mutate()
            else if (session.today.error !== undefined) void session.today.mutate()
            else card.gradeAction.retry()
        },
    }
}
