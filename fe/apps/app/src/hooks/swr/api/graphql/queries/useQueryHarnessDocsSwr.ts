"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { queryHarnessDocs } from "@/modules/api/graphql/queries/query-harness-docs"
import { docRowsOf } from "@/modules/harness-view"
import type { HarnessDocRowView } from "@/modules/types"
import { readOrThrow } from "@/modules/api"

/** Cache identity of this read; the viewer and every argument are part of the key. */
export const QUERY_HARNESS_DOCS_SWR_KEY = "QUERY_HARNESS_DOCS_SWR_KEY"

/** Reads the articles of part 3. */
export const useQueryHarnessDocsSwr = (locale: string): SWRResponse<ReadonlyArray<HarnessDocRowView>> => {
    const viewer = viewerKey(QUERY_HARNESS_DOCS_SWR_KEY, useViewerId())
    return useSWR<ReadonlyArray<HarnessDocRowView>>(viewer === null ? null : [...viewer, locale], () =>
        readOrThrow(() => queryHarnessDocs({ request: { locale } }), (d) => docRowsOf(d.harnessDocs), "harnessDocs"),
    )
}
