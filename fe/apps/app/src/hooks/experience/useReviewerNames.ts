"use client"

import { useTranslations } from "next-intl"
import { reviewerWordsOf, type AppointedReviewers } from "@/hooks/reviewQueue"
import { useQueryReviewerNamesSwr, type ExperienceReviewersView } from "@/hooks/swr"

/** A whole account id, the only thing the appointment field takes. */
const ACCOUNT_ID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i

/** The names the teacher's reviewer views say: of the appointed reviewers, and of the account id being typed. */
export interface ReviewerNames {
    readonly appointed: AppointedReviewers
    /** True while the names of the reviewers are first read. */
    readonly isNaming: boolean
    /** How a reviewer is said in a choice. */
    readonly choiceOf: (reviewerId: string) => string
    /** Who the typed id stands for, or undefined before it is read. */
    readonly preview: string | undefined
    /** Why the typed id cannot be appointed: no account has it. */
    readonly problem: string | undefined
    /** True once the typed id is whole. */
    readonly isIdWhole: boolean
}

/** Reads the names behind the appointed reviewers in one read, and behind the typed id once it is whole. */
export const useReviewerNames = (rows: ExperienceReviewersView, typedId: string): ReviewerNames => {
    const t = useTranslations("app.experience.queue")
    const ids = rows.map((row) => row.reviewerId)
    const names = useQueryReviewerNamesSwr(ids)
    const typed = ACCOUNT_ID.test(typedId) ? [typedId] : []
    const typedName = useQueryReviewerNamesSwr(typed)
    const isUnknown = typed.length > 0 && typedName.data?.length === 0
    const reviewerOf = reviewerWordsOf(ids, names.data, t)
    return {
        appointed: { rows, names: names.data },
        isNaming: names.isLoading,
        choiceOf: (reviewerId) => reviewerOf(reviewerId).choice,
        preview:
            typed.length === 0 || typedName.data === undefined || isUnknown
                ? undefined
                : t("appointName", { name: typedName.data[0]?.displayName ?? t("reviewerNoName") }),
        problem: isUnknown ? t("appointUnknown") : undefined,
        isIdWhole: typed.length > 0,
    }
}
