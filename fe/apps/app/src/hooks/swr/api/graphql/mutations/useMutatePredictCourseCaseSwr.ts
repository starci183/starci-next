"use client"

import useSWRMutation, { type SWRMutationResponse } from "swr/mutation"
import { failing, type PredictCourseCaseInput, type PredictCourseCaseMutation } from "@/modules/api"
import { mutatePredictCourseCase } from "@/modules/api/graphql/mutations/mutation-predict-course-case"

/** Cache identity of the predict-course-case write. */
export const MUTATE_PREDICT_COURSE_CASE_SWR_KEY = "MUTATE_PREDICT_COURSE_CASE_SWR"

/** The prediction the back end stored: its case and the option kept (null for a skip). */
export type PredictedCourseCase = PredictCourseCaseMutation["predictCourseCase"]

type UseMutatePredictCourseCaseSwr = { readonly arg: PredictCourseCaseInput }

/**
 * Stores what the learner predicted for a case before its first run (or that they skipped it); the first answer stays on the back end.
 * The trigger rejects with the typed failure (COURSE_PREDICT_CLOSED once the case ran, COURSE_CASE_LOCKED).
 */
export const useMutatePredictCourseCaseSwr = (): SWRMutationResponse<
    PredictedCourseCase,
    unknown,
    string,
    PredictCourseCaseInput
> =>
    useSWRMutation<PredictedCourseCase, unknown, string, PredictCourseCaseInput>(
        MUTATE_PREDICT_COURSE_CASE_SWR_KEY,
        async (_key: string, { arg }: UseMutatePredictCourseCaseSwr) => {
            const { data } = await failing(() => mutatePredictCourseCase({ request: arg }))
            if (data === undefined) throw new Error("predictCourseCase answered no data")
            return data.predictCourseCase
        },
    )
