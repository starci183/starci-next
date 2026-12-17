"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { type CourseCasePredictionsQuery, readOrThrow } from "@/modules/api"
import { queryCourseCasePredictions } from "@/modules/api/graphql/queries/query-course-case-predictions"

/** Cache identity of the predictions read; the viewer, the lesson and the learner's progress are part of the key. */
export const QUERY_COURSE_CASE_PREDICTIONS_SWR_KEY = "QUERY_COURSE_CASE_PREDICTIONS_SWR"

/** The prediction of every case of one lesson that asks one. */
export type CourseCasePredictionsRead = CourseCasePredictionsQuery["courseCasePredictions"]["predictions"]

/** Reads the prediction questions of one lesson. */
export const useQueryCourseCasePredictionsSwr = (
    lessonId: string,
    locale: string,
    progressKey: string,
    isEnabled: boolean,
): SWRResponse<CourseCasePredictionsRead> => {
    const viewer = viewerKey(QUERY_COURSE_CASE_PREDICTIONS_SWR_KEY, useViewerId())
    return useSWR<CourseCasePredictionsRead>(
        viewer === null || !isEnabled ? null : [...viewer, lessonId, locale, progressKey],
        () =>
            readOrThrow(
                () => queryCourseCasePredictions({ request: { lessonId, locale } }),
                (d) => d.courseCasePredictions.predictions,
                "courseCasePredictions",
            ),
        { keepPreviousData: true },
    )
}
