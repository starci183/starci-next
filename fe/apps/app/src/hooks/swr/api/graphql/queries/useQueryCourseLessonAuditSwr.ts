"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { type CourseLessonAuditQuery, readOrThrow } from "@/modules/api"
import { queryCourseLessonAudit } from "@/modules/api/graphql/queries/query-course-lesson"

/** Cache identity of the lesson's audit read. */
export const QUERY_COURSE_LESSON_AUDIT_SWR_KEY = "QUERY_COURSE_LESSON_AUDIT_SWR"

/** The stored audit of one course lesson as the back end answers it. */
export type CourseLessonAuditRead = CourseLessonAuditQuery["courseLesson"]["audit"]

/** Reads the stored audit of one lesson; `isEnabled` is true only on the dev-only Audit tab. */
export const useQueryCourseLessonAuditSwr = (
    lessonId: string,
    locale: string,
    isEnabled: boolean,
): SWRResponse<CourseLessonAuditRead> => {
    const viewer = viewerKey(QUERY_COURSE_LESSON_AUDIT_SWR_KEY, useViewerId())
    return useSWR<CourseLessonAuditRead>(viewer === null || !isEnabled ? null : [...viewer, lessonId, locale], () =>
        readOrThrow(
            () => queryCourseLessonAudit({ request: { lessonId, locale } }),
            (d) => d.courseLesson.audit,
            "courseLessonAudit",
        ),
    )
}
