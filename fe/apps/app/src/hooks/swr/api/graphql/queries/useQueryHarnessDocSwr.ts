"use client"

import { viewerKey } from "@starci/next-data"
import useSWR, { type SWRResponse } from "swr"
import { useViewerId } from "@/hooks/viewer"
import { queryHarnessDoc } from "@/modules/api/graphql/queries/query-harness-doc"
import { docOf } from "@/modules/harness-view"
import type { HarnessDocView } from "@/modules/types"
import { readOrThrow } from "@/modules/api"

/** Cache identity of this read; the viewer and every argument are part of the key. */
export const QUERY_HARNESS_DOC_SWR_KEY = "QUERY_HARNESS_DOC_SWR_KEY"

/** Reads one article with its sections. */
export const useQueryHarnessDocSwr = (slug: string, locale: string): SWRResponse<HarnessDocView> => {
    const viewer = viewerKey(QUERY_HARNESS_DOC_SWR_KEY, useViewerId())
    return useSWR<HarnessDocView>(viewer === null ? null : [...viewer, slug, locale], () =>
        readOrThrow(() => queryHarnessDoc({ request: { slug, locale } }), (d) => docOf(d.harnessDoc), "harnessDoc"),
    )
}
