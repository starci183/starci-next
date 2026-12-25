"use client"

import { useCallback, useMemo } from "react"
import { useSession } from "@/hooks/auth"
import {
    useQueryCourseCasesSwr,
    useQueryCourseLabSwr,
    useQueryCourseLessonAuditSwr,
    useQueryCourseLessonSwr,
    useQueryCourseSwr,
    type CourseRead,
} from "@/hooks/swr"
import type { CourseCasesRecord, CourseLessonRecord, CoursePredictionsRecord } from "@/modules/course-lesson"
import { useCourseLoopReads } from "./useCourseLoopReads"

/** What the lesson page reads: the record, where the learner stands in each case and how far the lab on their machine is. */
export type CourseLessonReads = {
    readonly lesson: CourseLessonRecord | undefined
    readonly course: CourseRead | undefined
    readonly marks: CourseCasesRecord | undefined
    readonly predictions: CoursePredictionsRecord | undefined
    readonly labPhase: string | undefined
    readonly isPassed: boolean
    readonly error: unknown
    readonly isLoading: boolean
    readonly isValidating: boolean
    readonly refresh: () => void
    readonly refreshPredictions: () => void
}

/**
 * The reads of the lesson page. The cases are read every few seconds while a loop is on screen,
 * and the lab is read for the one fact the pages after the setup need: whether the machine finished setting it up.
 */
export const useCourseLessonReads = (
    courseId: string,
    lessonId: string,
    locale: string,
    isOnLoop: boolean,
    isOnAudit = false,
): CourseLessonReads => {
    const isSignedIn = useSession().status === "signed-in"
    const course = useQueryCourseSwr(courseId, isSignedIn).data
    const lessonRead = useQueryCourseLessonSwr(lessonId, locale, isSignedIn)
    const auditRead = useQueryCourseLessonAuditSwr(lessonId, locale, isSignedIn && isOnAudit)
    const record = useMemo(
        () =>
            lessonRead.data === undefined || auditRead.data === undefined
                ? lessonRead.data
                : { ...lessonRead.data, audit: auditRead.data },
        [lessonRead.data, auditRead.data],
    )
    const casesRead = useQueryCourseCasesSwr(lessonId, isSignedIn && record !== undefined, isOnLoop)
    const { lesson, predictions, refreshPredictions } = useCourseLoopReads({
        lessonId,
        locale,
        record,
        marks: casesRead.data,
        isEnabled: isSignedIn && isOnLoop && casesRead.data !== undefined,
    })
    const labRead = useQueryCourseLabSwr(lesson?.lab ?? "", lessonId, isSignedIn && lesson !== undefined, false)
    const { mutate: refreshLesson } = lessonRead
    const { mutate: refreshCases } = casesRead
    const refresh = useCallback((): void => {
        void refreshLesson()
        void refreshCases()
    }, [refreshLesson, refreshCases])
    return {
        lesson,
        course,
        marks: casesRead.data,
        predictions,
        labPhase: labRead.data?.phase,
        isPassed: labRead.data?.latestSubmission?.passed === true,
        error: lessonRead.error ?? casesRead.error,
        isLoading:
            lessonRead.isLoading || (lesson !== undefined && casesRead.data === undefined && casesRead.isLoading),
        isValidating: lessonRead.isValidating || casesRead.isValidating,
        refresh,
        refreshPredictions,
    }
}
