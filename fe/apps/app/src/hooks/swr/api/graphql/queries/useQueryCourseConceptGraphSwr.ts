"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { type CourseConceptGraphQuery, readOrThrow } from "@/modules/api"
import { queryCourseConceptGraph } from "@/modules/api/graphql/queries/query-course-concept-graph"

/** Cache identity of the concept graph read; the viewer is part of the key. */
export const QUERY_COURSE_CONCEPT_GRAPH_SWR_KEY = "QUERY_COURSE_CONCEPT_GRAPH_SWR"

/** The Essentials concept graph: its clusters and its bubbles. */
export type CourseConceptGraphRead = CourseConceptGraphQuery["courseConceptGraph"]

/** Reads the Essentials concept graph; `isEnabled` is false while there is no signed-in reader. */
export const useQueryCourseConceptGraphSwr = (isEnabled: boolean): SWRResponse<CourseConceptGraphRead> => {
    const viewer = viewerKey(QUERY_COURSE_CONCEPT_GRAPH_SWR_KEY, useViewerId())
    return useSWR<CourseConceptGraphRead>(viewer === null || !isEnabled ? null : viewer, () =>
        readOrThrow(() => queryCourseConceptGraph(), (d) => d.courseConceptGraph, "courseConceptGraph"),
    )
}
