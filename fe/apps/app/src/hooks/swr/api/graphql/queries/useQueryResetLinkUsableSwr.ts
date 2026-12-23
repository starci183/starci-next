"use client"

import useSWR, { type SWRResponse } from "swr"
import { failing } from "@/modules/api"
import { queryResetLinkUsable } from "@/modules/api/graphql/queries/query-reset-link-usable"

/** Cache identity of the reset link check, by the token of the link. */
export const QUERY_RESET_LINK_USABLE_SWR_KEY = "QUERY_RESET_LINK_USABLE_SWR"

/** Reads once whether the reset link still works; without a token there is nothing to ask. */
export const useQueryResetLinkUsableSwr = (token: string | undefined): SWRResponse<boolean> =>
    useSWR<boolean>(
        token === undefined ? null : [QUERY_RESET_LINK_USABLE_SWR_KEY, token],
        async () => {
            const { data } = await failing(() => queryResetLinkUsable({ token: token ?? "" }))
            if (data === undefined) throw new Error("resetLinkUsable answered no data")
            return data.resetLinkUsable
        },
        // Asked once: a link spent by this very form must not turn into the dead-link words before the page leaves.
        { revalidateOnFocus: false, revalidateOnReconnect: false, shouldRetryOnError: false, revalidateIfStale: false },
    )
