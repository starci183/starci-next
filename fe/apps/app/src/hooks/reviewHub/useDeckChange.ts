"use client"

import { toastQueue } from "@starci/grammar/common"
import { useTranslations } from "next-intl"
import { useReviewDeckActions } from "@/hooks/review"
import { useRefusalToast } from "@/modules/toast"
import type { ReviewDeckSummaryView } from "@/modules/types"

/** The change of a deck the learner presses: the deck being changed and the command. */
type DeckChange = {
    readonly change: (deck: ReviewDeckSummaryView) => Promise<void>
    readonly pendingId: string | undefined
}

/** Adds or removes a deck; an add that went through answers with a toast that can undo it, a failed change is told by a toast. */
export const useDeckChange = (): DeckChange => {
    const t = useTranslations("app.review.decks")
    const actions = useReviewDeckActions()
    const { refuse, closeLast } = useRefusalToast()
    const change = async (deck: ReviewDeckSummaryView): Promise<void> => {
        closeLast()
        const done = await actions.toggle(deck)
        if (done.kind === "failed") refuse({ title: t("failed") })
        if (done.kind !== "added") return
        toastQueue.add({
            tone: "affirmative",
            title: t("addedTitle", { title: deck.title }),
            description: t("addedText", { count: done.count }),
            action: { label: t("undo"), onAction: () => void change({ ...deck, added: true }) },
        })
    }
    return { change, pendingId: actions.pendingId }
}
