"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { failing, type CourseCasePredictionsQuery } from "@/modules/api"
import { queryCourseCasePredictions } from "@/modules/api/graphql/queries/query-course-case-predictions"

/** Cache identity of the predictions read; the viewer, the lesson and the learner's progress are part of the key. */
export const QUERY_COURSE_CASE_PREDICTIONS_SWR_KEY = "QUERY_COURSE_CASE_PREDICTIONS_SWR"

/** The prediction of every case of one lesson that asks one. */
export type CourseCasePredictionsRead = CourseCasePredictionsQuery["courseCasePredictions"]["predictions"]

/**
 * Reads the prediction questions of one lesson; `isEnabled` is true only on a loop page. `progressKey` names each case's last run: the
 * server tells a prediction's real outcome once its case ran, so a new key reads again at that moment and never on every poll of the cases.
 * A read that fails leaves the predictions out: the lesson never waits on them.
 */
export const useQueryCourseCasePredictionsSwr = (
    lessonId: string,
    locale: string,
    progressKey: string,
    isEnabled: boolean,
): SWRResponse<CourseCasePredictionsRead> => {
    const viewer = viewerKey(QUERY_COURSE_CASE_PREDICTIONS_SWR_KEY, useViewerId())
    return useSWR<CourseCasePredictionsRead>(
        viewer === null || !isEnabled ? null : [...viewer, lessonId, locale, progressKey],
        async () => {
            const { data } = await failing(() => queryCourseCasePredictions({ request: { lessonId, locale } }))
            if (data === undefined) throw new Error("courseCasePredictions answered no data")
            return data.courseCasePredictions.predictions
        },
        { keepPreviousData: true },
    )
}
