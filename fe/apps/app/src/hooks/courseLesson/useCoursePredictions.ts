"use client"

import { useCallback, useState } from "react"
import { useMutatePredictCourseCaseSwr } from "@/hooks/swr"

/** What the learner's predictions do: the case whose answer is being stored and the command that stores one. */
export type CoursePredict = {
    /** The case whose prediction is being stored right now; undefined when none is. */
    readonly predicting: string | undefined
    /** Stores the option chosen for a case before its first run, or the skip (null). Never blocks the run command. */
    readonly choose: (caseId: string, optionId: string | null) => void
}

/** What the predictions need from the page: the lesson and what to read again once an answer was stored (or refused). */
type CoursePredictParams = {
    readonly lessonId: string
    readonly onStored: () => void
}

/**
 * Stores the learner's answer to a case's prediction question through `predictCourseCase`. A failure is left quiet: the question is a
 * learning aid, never a gate, so the page only reads the predictions again and shows what the back end holds.
 */
export const useCoursePredict = (params: CoursePredictParams): CoursePredict => {
    const { lessonId, onStored } = params
    const { trigger } = useMutatePredictCourseCaseSwr()
    const [predicting, setPredicting] = useState<string | undefined>(undefined)
    const choose = useCallback(
        (caseId: string, optionId: string | null): void => {
            setPredicting(caseId)
            trigger({ lessonId, caseId, optionId })
                .catch(() => undefined)
                .finally(() => {
                    setPredicting(undefined)
                    onStored()
                })
        },
        [trigger, lessonId, onStored],
    )
    return { predicting, choose }
}
