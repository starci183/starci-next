"use client"

import type { AppointReviewerCardProps, AppointReviewerValue, AssignItemCardProps } from "@starci-next/ui"
import { useTranslations } from "next-intl"
import { useState } from "react"
import {
    useMutateAssignExperienceSwr,
    useMutateSetExperienceReviewerSwr,
    useQueryExperienceReviewersSwr,
} from "@/hooks/swr"
import { useReviewerAdminLabels } from "./useReviewerAdminLabels"
import { useReviewerNames, type ReviewerNames } from "./useReviewerNames"
import { useReviewerForm } from "./useReviewerForm"
import { useReviewerWrite } from "./useReviewerWrite"
import type { EndReviewerQuestion } from "@/modules/types"
import { SIDEBAR_PARTS } from "./experience.shared"
import { useExperienceReviewWords } from "./useExperienceReviewWords"

/** The choice of the reassign form that sends the item back to the teacher's queue. */
const TEACHER_QUEUE = "teacher"

/** The capacity the form proposes, the proposed default of Q-CA-3. */
const DEFAULT_CAPACITY = 30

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
    const t = useTranslations("app.experience.queue")
    const words = useExperienceReviewWords()
    const reviewers = useQueryExperienceReviewersSwr(isTeacher)
    const setReviewer = useMutateSetExperienceReviewerSwr()
    const assignWrite = useMutateAssignExperienceSwr()
    const [form, setForm] = useState<AppointReviewerValue>({ reviewerId: "", parts: [], capacity: DEFAULT_CAPACITY })
    const [assignTo, setAssignTo] = useState(TEACHER_QUEUE)
    const write = useReviewerWrite(() => Promise.all([reviewers.mutate(), reload()]))
    const [endingId, setEndingId] = useState<string>()
    const labels = useReviewerAdminLabels()
    const names = useReviewerNames(reviewers.data ?? [], form.reviewerId)
    const { openForm, open, close, send } = useReviewerForm(write)
    const appointCard: AppointReviewerCardProps = {
        labels: labels.appoint,
        parts: SIDEBAR_PARTS.map((part) => ({ id: part, label: words.part(part) })),
        value: form,
        preview: names.preview,
        problem: names.problem,
        canSubmit: names.canAppoint,
        isWorking: write.isWorking,
        isOpen: openForm === "appoint",
        outcome: write.outcome,
        on: {
            open: () => open("appoint"),
            close,
            changeReviewer: (reviewerId) => setForm((value) => ({ ...value, reviewerId: reviewerId.trim() })),
            changeParts: (parts) => setForm((value) => ({ ...value, parts })),
            changeCapacity: (capacity) => setForm((value) => ({ ...value, capacity })),
            submit: () =>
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
                ),
        },
    }
    const assignCard: AssignItemCardProps = {
        labels: labels.assign,
        choices: [
            { id: TEACHER_QUEUE, label: t("teacherQueue") },
            ...(reviewers.data ?? []).map((row) => ({
                id: row.reviewerId,
                label: names.choiceOf(row.reviewerId),
            })),
        ],
        selected: assignTo,
        isLoading: reviewers.isLoading || names.isNaming,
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
    return {
        names,
        appointCard,
        assignCard,
        askEnd: (reviewerId) => {
            write.clear()
            setEndingId(reviewerId)
        },
        ending:
            endingId === undefined
                ? undefined
                : {
                      title: t("endTitle", { name: names.choiceOf(endingId) }),
                      text: t("endText", {
                          open: reviewers.data?.find((row) => row.reviewerId === endingId)?.openItems ?? 0,
                      }),
                      confirm: t("endReviewer"),
                      keep: t("endKeep"),
                      on: {
                          confirm: () =>
                              write
                                  .run(
                                      () =>
                                          setReviewer.trigger({
                                              reviewerId: endingId,
                                              parts: [],
                                              capacity: null,
                                              conflicts: [],
                                              end: true,
                                          }),
                                      labels.ended,
                                  )
                                  .then(() => setEndingId(undefined)),
                          cancel: () => setEndingId(undefined),
                      },
                  },
    }
}
