"use client"

import { toastQueue } from "@starci/grammar/common"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useReviewDeckActions } from "@/hooks/review"
import type { ReviewDeckSummaryView } from "@/modules/types"

/** The change of a deck the learner presses: whether the last one failed, the deck being changed, and the command. */
type DeckChange = {
    readonly change: (deck: ReviewDeckSummaryView) => Promise<void>
    readonly isFailed: boolean
    readonly pendingId: string | undefined
}

/** Adds or removes a deck; an add that went through answers with a toast that can undo it, a failed change stays on the page. */
export const useDeckChange = (): DeckChange => {
    const t = useTranslations("app.review.decks")
    const actions = useReviewDeckActions()
    const [isFailed, setIsFailed] = useState(false)
    const change = async (deck: ReviewDeckSummaryView): Promise<void> => {
        setIsFailed(false)
        const done = await actions.toggle(deck)
        setIsFailed(done.kind === "failed")
        if (done.kind !== "added") return
        toastQueue.add({
            tone: "affirmative",
            title: t("addedTitle", { title: deck.title }),
            description: t("addedText", { count: done.count }),
            action: { label: t("undo"), onAction: () => void change({ ...deck, added: true }) },
        })
    }
    return { change, isFailed, pendingId: actions.pendingId }
}
