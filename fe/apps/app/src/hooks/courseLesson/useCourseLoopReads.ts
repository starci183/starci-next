"use client"

import { useCallback, useMemo } from "react"
import {
    useQueryCourseCasePredictionsSwr,
    useQueryCourseLessonBeforeAfterSwr,
    type CourseLessonBeforeAfterRead,
} from "@/hooks/swr"
import type { CourseCasesRecord, CourseLessonRecord, CoursePredictionsRecord } from "@/modules/course-lesson"

const withBeforeAfter = (
    lesson: CourseLessonRecord | undefined,
    blocks: CourseLessonBeforeAfterRead | undefined,
): CourseLessonRecord | undefined => {
    if (lesson === undefined || blocks === undefined) return lesson
    const blockOf = new Map(blocks.map((each) => [each.id, each.beforeAfter] as const))
    return {
        ...lesson,
        happy: lesson.happy.map((each) =>
            blockOf.has(each.id) ? { ...each, beforeAfter: blockOf.get(each.id) ?? null } : each,
        ),
        unhappy: lesson.unhappy.map((each) =>
            blockOf.has(each.id) ? { ...each, beforeAfter: blockOf.get(each.id) ?? null } : each,
        ),
    }
}

/** Inputs for reading loop-specific before-and-after blocks and case predictions. */
export type CourseLoopReadsInput = {
    readonly lessonId: string
    readonly locale: string
    readonly record: CourseLessonRecord | undefined
    readonly marks: CourseCasesRecord | undefined
    readonly isEnabled: boolean
}

/** Merged lesson record and prediction state returned by loop-only SWR reads. */
export type CourseLoopReads = {
    readonly lesson: CourseLessonRecord | undefined
    readonly predictions: CoursePredictionsRecord | undefined
    readonly refreshPredictions: () => void
}

/** Reads the loop-only before-and-after blocks and case predictions, merging before-and-after into the lesson record. */
export const useCourseLoopReads = (input: CourseLoopReadsInput): CourseLoopReads => {
    const { lessonId, locale, record, marks, isEnabled } = input
    const progressKey = (marks?.cases ?? [])
        .map(
            (each) =>
                `${each.caseId}:${each.everGreen ? "1" : "0"}:${each.solutionOpened ? "1" : "0"}:${each.lastRun?.ranAt ?? ""}`,
        )
        .join(",")
    const beforeAfterRead = useQueryCourseLessonBeforeAfterSwr(lessonId, locale, progressKey, isEnabled)
    const lesson = useMemo(() => withBeforeAfter(record, beforeAfterRead.data), [record, beforeAfterRead.data])
    const ranKey = (marks?.cases ?? []).map((each) => `${each.caseId}:${each.lastRun?.ranAt ?? ""}`).join(",")
    const predictionsRead = useQueryCourseCasePredictionsSwr(lessonId, locale, ranKey, isEnabled)
    const { mutate: refreshPredictionsRead } = predictionsRead
    const refreshPredictions = useCallback((): void => {
        void refreshPredictionsRead()
    }, [refreshPredictionsRead])
    return { lesson, predictions: predictionsRead.data, refreshPredictions }
}
