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
    readonly update: (change: (work: ReviewCardWork) => ReviewCardWork) => void
    readonly onGraded: (grade: ReviewGrade, result: ReviewGradeResultView) => void
}

/** The grade of the item on screen. */
export type ReviewGradeAction = {
    readonly isGrading: boolean
    readonly grade: (grade: ReviewGrade) => void
}

/** Stores the self-grade of the revealed item; a failed save says so in a toast and keeps the item on screen, so a grade can be pressed again. */
export const useReviewGrade = (params: ReviewGradeParams): ReviewGradeAction => {
    const { itemId, work, update, onGraded } = params
    const grader = useMutateGradeReviewCardSwr()
    const t = useTranslations("app.review")
    const refuse = useRefusalToast()
    const grade = useCallback(
        (each: ReviewGrade) => {
            if (work.flipped === undefined || itemId === undefined || grader.isMutating) return
            const checked = Object.values(work.clozeResults)
            void grader
                .trigger({
                    itemId,
                    revision: work.flipped.revision,
                    grade: each,
                    ...(checked.length === 0 ? {} : { clozeCorrect: checked.every(Boolean) }),
                })
                .then((result) => onGraded(each, result))
                .catch((error: unknown) => {
                    const isConflict = isReviewRevisionConflict(error)
                    update((before) => ({ ...before, isConflict }))
                    if (isConflict) return
                    refuse({
                        title: t("session.saveFailedTitle"),
                        description: t("session.saveFailedBody"),
                    })
                })
        },
        [grader, itemId, onGraded, update, work.clozeResults, work.flipped, refuse, t],
    )
    return { isGrading: grader.isMutating, grade }
}
