"use client"

import type { AssignItemCardProps } from "@starci-next/ui"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutateAssignExperienceSwr, type ExperienceReviewersView } from "@/hooks/swr"
import type { ReviewerAdminLabels } from "./useReviewerAdminLabels"
import type { ReviewerForm } from "./useReviewerForm"
import type { ReviewerNames } from "./useReviewerNames"
import type { ReviewerWrite } from "./useReviewerWrite"

/** The choice of the reassign form that sends the item back to the teacher's queue. */
const TEACHER_QUEUE = "teacher"

/** What the reassign form works on: the item, the reviewers read with their names, the shared write and form, and the words. */
type AssignItemInput = {
    readonly itemId: string | undefined
    readonly reviewers: ExperienceReviewersView
    readonly areReviewersLoading: boolean
    readonly names: ReviewerNames
    readonly write: ReviewerWrite
    readonly form: ReviewerForm
    readonly labels: ReviewerAdminLabels
}

/** The form that hands one item to another reviewer, or back to the teacher's queue. */
export const useAssignItem = (input: AssignItemInput): AssignItemCardProps => {
    const { itemId, names, write, labels } = input
    const { openForm, open, close, send } = input.form
    const t = useTranslations("app.experience.queue")
    const assignWrite = useMutateAssignExperienceSwr()
    const [assignTo, setAssignTo] = useState(TEACHER_QUEUE)
    return {
        labels: labels.assign,
        choices: [
            { id: TEACHER_QUEUE, label: t("teacherQueue") },
            ...input.reviewers.map((row) => ({
                id: row.reviewerId,
                label: names.choiceOf(row.reviewerId),
            })),
        ],
        selected: assignTo,
        isLoading: input.areReviewersLoading || names.isNaming,
        isWorking: write.isWorking,
        isOpen: openForm === "assign",
        outcome: write.outcome,
        on: {
            open: () => open("assign"),
            close,
            select: setAssignTo,
            submit: () => {
                if (itemId === undefined) return
                const reviewerId = assignTo === TEACHER_QUEUE ? null : assignTo
                send(() => assignWrite.trigger({ itemId, reviewerId }), labels.assigned)
            },
        },
    }
}
