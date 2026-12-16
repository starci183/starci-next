import { z } from "zod"

const TEXT_MAX = 4000
const LIST_MAX = 500

/** Stored lab allowed terms entry. */
export interface RawLabTermEntry {
    readonly id: string
    readonly term: string
}

/** Schema for stored lab allowed terms. */
export const labTermsSchema: z.ZodType<ReadonlyArray<RawLabTermEntry>> = z
    .array(z.looseObject({ id: z.string().min(1).max(TEXT_MAX), term: z.string().min(1).max(TEXT_MAX) }))
    .max(LIST_MAX)

/** Schema for stored lab case ids. */
export const labCaseIdsSchema: z.ZodType<ReadonlyArray<string>> = z
    .array(z.string().min(1).max(TEXT_MAX))
    .max(LIST_MAX)
