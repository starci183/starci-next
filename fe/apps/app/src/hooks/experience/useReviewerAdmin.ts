"use client"

import type { AppointReviewerCardProps, AssignItemCardProps } from "@starci-next/ui"
import { useQueryExperienceReviewersSwr } from "@/hooks/swr"
import type { EndReviewerQuestion } from "@/modules/types"
import { useAppointReviewer } from "./useAppointReviewer"
import { useAssignItem } from "./useAssignItem"
import { useEndReviewer } from "./useEndReviewer"
import { useReviewerAdminLabels } from "./useReviewerAdminLabels"
import { useReviewerForm } from "./useReviewerForm"
import type { ReviewerNames } from "./useReviewerNames"
import { useReviewerWrite } from "./useReviewerWrite"

/** The teacher's reviewer appointments and reassignment: the reviewers read and the two forms, words included. */
export interface ReviewerAdmin {
    readonly names: ReviewerNames
    readonly appointCard: AppointReviewerCardProps
    readonly assignCard: AssignItemCardProps
    /** Asks before the appointment of this reviewer ends; nothing is written until the question is confirmed. */
    readonly askEnd: (reviewerId: string) => void
    readonly ending: EndReviewerQuestion | undefined
}

/**
 * Runs the Reviewers tab and the reassign form for the teacher: appoints or rescopes a reviewer, ends an appointment, and
 * reassigns the item `itemId` names, then reloads the reads. Idle for anyone but the teacher; the doors check the role again.
 */
export const useReviewerAdmin = (
    isTeacher: boolean,
    itemId: string | undefined,
    reload: () => Promise<unknown>,
): ReviewerAdmin => {
    const read = useQueryExperienceReviewersSwr(isTeacher)
    const reviewers = read.data ?? []
    const write = useReviewerWrite(() => Promise.all([read.mutate(), reload()]))
    const form = useReviewerForm(write)
    const labels = useReviewerAdminLabels()
    const { names, card: appointCard } = useAppointReviewer({ reviewers, write, form, labels })
    const assignCard = useAssignItem({
        itemId,
        reviewers,
        areReviewersLoading: read.isLoading,
        names,
        write,
        form,
        labels,
    })
    const ending = useEndReviewer({ reviewers, names, write, done: labels.ended })
    return { names, appointCard, assignCard, askEnd: ending.ask, ending: ending.question }
}
