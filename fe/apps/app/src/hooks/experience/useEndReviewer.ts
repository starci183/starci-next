"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutateSetExperienceReviewerSwr, type ExperienceReviewersView } from "@/hooks/swr"
import type { EndReviewerQuestion } from "@/modules/types"
import type { ReviewerNames } from "./useReviewerNames"
import type { ReviewerWrite } from "./useReviewerWrite"

/** What ending an appointment works on: the reviewers read with their names, the shared write, and what it says when done. */
type EndReviewerInput = {
    readonly reviewers: ExperienceReviewersView
    readonly names: ReviewerNames
    readonly write: ReviewerWrite
    readonly done: string
}

/** The question before an appointment ends, and the command that asks it. */
type EndReviewer = {
    readonly ask: (reviewerId: string) => void
    readonly question: EndReviewerQuestion | undefined
}

/** Asks before the appointment of a reviewer ends, naming them and the items that still wait on them; only the answer writes. */
export const useEndReviewer = (input: EndReviewerInput): EndReviewer => {
    const { reviewers, names, write, done } = input
    const t = useTranslations("app.experience.queue")
    const setReviewer = useMutateSetExperienceReviewerSwr()
    const [reviewerId, setReviewerId] = useState<string>()
    const close = (): void => setReviewerId(undefined)
    const end = async (id: string): Promise<void> => {
        const isDone = await write.run(
            () => setReviewer.trigger({ reviewerId: id, parts: [], capacity: null, conflicts: [], end: true }),
            done,
        )
        // A refused end keeps the question on screen.
        if (!isDone) throw new Error("appointment end refused")
        close()
    }
    return {
        ask: (id) => {
            write.clear()
            setReviewerId(id)
        },
        question:
            reviewerId === undefined
                ? undefined
                : {
                      title: t("endTitle", { name: names.choiceOf(reviewerId) }),
                      text: t("endText", {
                          open: reviewers.find((row) => row.reviewerId === reviewerId)?.openItems ?? 0,
                      }),
                      confirm: t("endReviewer"),
                      keep: t("endKeep"),
                      on: { confirm: () => end(reviewerId), cancel: close },
                  },
    }
}
