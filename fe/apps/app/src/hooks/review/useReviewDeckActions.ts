"use client"

import { useLocale } from "next-intl"
import { useCallback, useState } from "react"
import {
    useMutateAddReviewDeckSwr,
    useMutateRemoveReviewDeckSwr,
    useQueryReviewDecksSwr,
    useQueryReviewTodaySwr,
} from "@/hooks/swr"
import type { ReviewDeckSummaryView } from "@/modules/types"

/** What an add or a removal did to a deck, and how many cards it touched. */
export type ReviewDeckResult = { readonly kind: "added" | "removed" | "failed"; readonly count: number }

/** The add and remove actions of the decks screen. */
export type ReviewDeckActions = {
    readonly pendingId: string | undefined
    /** Adds the deck, or removes one already added; settles once the lists show the change. */
    readonly toggle: (deck: ReviewDeckSummaryView) => Promise<ReviewDeckResult>
}

/** Adds or removes a deck, then reads the decks and the queue of today again so both show the change. */
export const useReviewDeckActions = (): ReviewDeckActions => {
    const locale = useLocale()
    const decks = useQueryReviewDecksSwr(locale)
    const today = useQueryReviewTodaySwr(locale)
    const adder = useMutateAddReviewDeckSwr()
    const remover = useMutateRemoveReviewDeckSwr()
    const [pendingId, setPendingId] = useState<string | undefined>(undefined)
    const refreshDecks = decks.mutate
    const refreshToday = today.mutate
    const toggle = useCallback(
        async (deck: ReviewDeckSummaryView): Promise<ReviewDeckResult> => {
            const input = { deckId: deck.deckId }
            setPendingId(deck.deckId)
            try {
                const done: ReviewDeckResult = deck.added
                    ? { kind: "removed", count: (await remover.trigger(input)).suspended }
                    : { kind: "added", count: (await adder.trigger(input)).newCards }
                await Promise.all([refreshDecks(), refreshToday()])
                return done
            } catch {
                return { kind: "failed", count: 0 }
            } finally {
                setPendingId(undefined)
            }
        },
        [adder, refreshDecks, refreshToday, remover],
    )
    return { pendingId, toggle }
}
