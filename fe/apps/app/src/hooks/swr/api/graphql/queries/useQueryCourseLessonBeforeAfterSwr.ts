"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { type CourseLessonBeforeAfterQuery, readOrThrow } from "@/modules/api"
import { queryCourseLessonBeforeAfter } from "@/modules/api/graphql/queries/query-course-lesson"

/** Cache identity of the lesson's before-and-after read. */
export const QUERY_COURSE_LESSON_BEFORE_AFTER_SWR_KEY = "QUERY_COURSE_LESSON_BEFORE_AFTER_SWR"

/** The before-and-after block of every case of one lesson that has one, as the back end answers it. */
export type CourseLessonBeforeAfterRead = ReadonlyArray<
    | CourseLessonBeforeAfterQuery["courseLesson"]["unhappy"][number]
    | CourseLessonBeforeAfterQuery["courseLesson"]["happy"][number]
>

/** Reads the before-and-after block of every case of one lesson. */
export const useQueryCourseLessonBeforeAfterSwr = (
    lessonId: string,
    locale: string,
    progressKey: string,
    isEnabled: boolean,
): SWRResponse<CourseLessonBeforeAfterRead> => {
    const viewer = viewerKey(QUERY_COURSE_LESSON_BEFORE_AFTER_SWR_KEY, useViewerId())
    return useSWR<CourseLessonBeforeAfterRead>(
        viewer === null || !isEnabled ? null : [...viewer, lessonId, locale, progressKey],
        () =>
            readOrThrow(
                () => queryCourseLessonBeforeAfter({ request: { lessonId, locale } }),
                (d) => [...d.courseLesson.happy, ...d.courseLesson.unhappy],
                "courseLessonBeforeAfter",
            ),
    )
}
