"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { failing, type CourseCaseTraceQuery } from "@/modules/api"
import { queryCourseCaseTrace } from "@/modules/api/graphql/queries/query-course-case-trace"

/** Cache identity of the case timeline read; the viewer, the lesson, the case and the run are part of the key. */
export const QUERY_COURSE_CASE_TRACE_SWR_KEY = "QUERY_COURSE_CASE_TRACE_SWR"

/** The timeline of a case's newest red run as the back end answers it, or null when the machine uploaded none. */
export type CourseCaseTraceRead = CourseCaseTraceQuery["courseCaseTrace"]

/** How often the timeline is asked again while the run's own timeline has not arrived: the relay uploads it a moment after the result. */
const WAIT_POLL_MS = 3000

/** How long after a run the page keeps waiting for its timeline; a lab that writes none must not be asked about for ever. */
const WAIT_MAX_MS = 60_000

/**
 * Reads the timeline of the newest red run of one case. `ranAt` is the `ranAt` of the run on screen: it is part of the key, so each new
 * run reads again, and the read repeats every few seconds, for a minute, until the stored timeline is the one of that run (the relay sends it
 * right behind the result). `isEnabled` is true only while a red case is on screen on a loop page.
 */
export const useQueryCourseCaseTraceSwr = (
    lessonId: string,
    caseId: string,
    ranAt: string,
    isEnabled: boolean,
): SWRResponse<CourseCaseTraceRead> => {
    const viewer = viewerKey(QUERY_COURSE_CASE_TRACE_SWR_KEY, useViewerId())
    return useSWR<CourseCaseTraceRead>(
        viewer === null || !isEnabled ? null : [...viewer, lessonId, caseId, ranAt],
        async () => {
            const { data } = await failing(() => queryCourseCaseTrace({ request: { lessonId, caseId } }))
            if (data === undefined) throw new Error("courseCaseTrace answered no data")
            return data.courseCaseTrace
        },
        {
            refreshInterval: (data) =>
                data?.ranAt === ranAt || Date.now() - new Date(ranAt).getTime() > WAIT_MAX_MS ? 0 : WAIT_POLL_MS,
        },
    )
}
