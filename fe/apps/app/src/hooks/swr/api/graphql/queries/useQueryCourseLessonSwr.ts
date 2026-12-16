"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { type CourseLessonQuery, readOrThrow } from "@/modules/api"
import { queryCourseLesson } from "@/modules/api/graphql/queries/query-course-lesson"

/** Cache identity of the course lesson read; the viewer, the lesson and the language are part of the key. */
export const QUERY_COURSE_LESSON_SWR_KEY = "QUERY_COURSE_LESSON_SWR"

/** The record of one course lesson as the back end answers it. */
export type CourseLessonRead = CourseLessonQuery["courseLesson"]

/** Reads the record of one course lesson in the learner's language. */
export const useQueryCourseLessonSwr = (
    lessonId: string,
    locale: string,
    isEnabled: boolean,
): SWRResponse<CourseLessonRead> => {
    const viewer = viewerKey(QUERY_COURSE_LESSON_SWR_KEY, useViewerId())
    return useSWR<CourseLessonRead>(viewer === null || !isEnabled ? null : [...viewer, lessonId, locale], () =>
        readOrThrow(() => queryCourseLesson({ request: { lessonId, locale } }), (d) => d.courseLesson, "courseLesson"),
    )
}
