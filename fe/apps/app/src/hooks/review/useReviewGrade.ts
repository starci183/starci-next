"use client"

import { useTranslations } from "next-intl"
import { useCallback } from "react"
import { useMutateGradeReviewCardSwr } from "@/hooks/swr"
import { useRefusalToast } from "@/modules/toast"
import type { ReviewGrade, ReviewGradeResultView } from "@/modules/types"
import type { ReviewCardWork } from "./useReviewCardWork"
import { isReviewRevisionConflict } from "./review.shared"

/** What a grade needs. */
type ReviewGradeParams = {
    readonly itemId: string | undefined
    readonly work: ReviewCardWork
    readonly onGraded: (grade: ReviewGrade, result: ReviewGradeResultView) => void
    /** Reads the card again, the way on when another device graded it first. */
    readonly reload: () => void
}

/** The grade of the item on screen. */
export type ReviewGradeAction = {
    readonly isGrading: boolean
    readonly grade: (grade: ReviewGrade) => void
}

/** Stores the self-grade of the revealed item; a failed save says so in a toast and keeps the item on screen, so a grade can be pressed again. */
export const useReviewGrade = (params: ReviewGradeParams): ReviewGradeAction => {
    const { itemId, work, onGraded, reload } = params
    const grader = useMutateGradeReviewCardSwr()
    const t = useTranslations("app.review")
    const { refuse, closeLast } = useRefusalToast()
    const grade = useCallback(
        (each: ReviewGrade) => {
            if (work.flipped === undefined || itemId === undefined || grader.isMutating) return
            const checked = Object.values(work.clozeResults)
            closeLast()
            void grader
                .trigger({
                    itemId,
                    revision: work.flipped.revision,
                    grade: each,
                    ...(checked.length === 0 ? {} : { clozeCorrect: checked.every(Boolean) }),
                })
                .then((result) => onGraded(each, result))
                .catch((error: unknown) => {
                    refuse(
                        isReviewRevisionConflict(error)
                            ? {
                                  title: t("session.conflictTitle"),
                                  description: t("session.conflictBody"),
                                  tone: "cautionary",
                                  action: { label: t("session.reload"), onAction: reload },
                              }
                            : { title: t("session.saveFailedTitle"), description: t("session.saveFailedBody") },
                    )
                })
        },
        [grader, itemId, onGraded, reload, work.clozeResults, work.flipped, refuse, closeLast, t],
    )
    return { isGrading: grader.isMutating, grade }
}
