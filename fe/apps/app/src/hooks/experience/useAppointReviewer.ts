"use client"

import type { AppointReviewerCardProps, AppointReviewerValue } from "@starci-next/ui"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutateSetExperienceReviewerSwr, type ExperienceReviewersView } from "@/hooks/swr"
import { SIDEBAR_PARTS } from "./experience.shared"
import { useExperienceReviewWords } from "./useExperienceReviewWords"
import type { ReviewerAdminLabels } from "./useReviewerAdminLabels"
import type { ReviewerForm } from "./useReviewerForm"
import { useReviewerNames, type ReviewerNames } from "./useReviewerNames"
import type { ReviewerWrite } from "./useReviewerWrite"

/** The capacity the form proposes, the proposed default of Q-CA-3. */
const DEFAULT_CAPACITY = 30

/** What the appointment form works on: the reviewers read, the shared write and form, and the words. */
type AppointReviewerInput = {
    readonly reviewers: ExperienceReviewersView
    readonly write: ReviewerWrite
    readonly form: ReviewerForm
    readonly labels: ReviewerAdminLabels
}

/** The appointment form, and the names its account id and the appointed reviewers are read into. */
type AppointReviewer = {
    readonly names: ReviewerNames
    readonly card: AppointReviewerCardProps
}

/** The form that appoints a reviewer or changes the scope of one; without a whole account id its field says so and nothing is sent. */
export const useAppointReviewer = (input: AppointReviewerInput): AppointReviewer => {
    const { write, labels } = input
    const { openForm, open, close, send } = input.form
    const t = useTranslations("app.experience.queue")
    const words = useExperienceReviewWords()
    const setReviewer = useMutateSetExperienceReviewerSwr()
    const [form, setForm] = useState<AppointReviewerValue>({ reviewerId: "", parts: [], capacity: DEFAULT_CAPACITY })
    const [isIdMissing, setIsIdMissing] = useState(false)
    const names = useReviewerNames(input.reviewers, form.reviewerId)
    const card: AppointReviewerCardProps = {
        labels: labels.appoint,
        parts: SIDEBAR_PARTS.map((part) => ({ id: part, label: words.part(part) })),
        value: form,
        preview: names.preview,
        problem: names.problem ?? (isIdMissing ? t("reviewerSubjectMissing") : undefined),
        isWorking: write.isWorking,
        isOpen: openForm === "appoint",
        outcome: write.outcome,
        on: {
            open: () => {
                setIsIdMissing(false)
                open("appoint")
            },
            close,
            changeReviewer: (reviewerId) => {
                setIsIdMissing(false)
                setForm((value) => ({ ...value, reviewerId: reviewerId.trim() }))
            },
            changeParts: (parts) => setForm((value) => ({ ...value, parts })),
            changeCapacity: (capacity) => setForm((value) => ({ ...value, capacity })),
            submit: () => {
                setIsIdMissing(!names.isIdWhole)
                if (!names.isIdWhole || names.problem !== undefined) return
                send(
                    () =>
                        setReviewer.trigger({
                            reviewerId: form.reviewerId,
                            parts: [...form.parts],
                            capacity: form.capacity,
                            conflicts: [],
                            end: false,
                        }),
                    labels.appointed,
                )
            },
        },
    }
    return { names, card }
}
