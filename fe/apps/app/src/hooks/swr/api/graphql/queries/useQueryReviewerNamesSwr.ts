"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { answeredData, failing, type ReviewerNamesQuery } from "@/modules/api"
import { queryReviewerNames } from "@/modules/api/graphql/queries/query-reviewer-names"

/** Cache identity of the reviewerNames read; the viewer and the accounts asked are part of the key. */
export const QUERY_REVIEWER_NAMES_SWR_KEY = "QUERY_REVIEWER_NAMES_SWR"

/** Each account asked with the name it is known by. */
export type ReviewerNamesView = ReviewerNamesQuery["reviewerNames"]

/** Reads the names behind reviewer accounts; idle while there is none to ask about. */
export const useQueryReviewerNamesSwr = (accountIds: ReadonlyArray<string>): SWRResponse<ReviewerNamesView> => {
    const viewer = viewerKey(QUERY_REVIEWER_NAMES_SWR_KEY, useViewerId())
    return useSWR<ReviewerNamesView>(
        viewer === null || accountIds.length === 0 ? null : [viewer, ...accountIds],
        async () =>
            (
                await answeredData(
                    failing(() => queryReviewerNames({ request: { accountIds: [...accountIds] } })),
                    "reviewerNames",
                )
            ).reviewerNames,
    )
}
