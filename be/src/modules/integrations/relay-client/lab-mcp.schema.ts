import { z } from "zod"

/** Bounded inspect tool input parameters. */
export interface InspectToolInput {
    /** View id declared in `mcp.inspect`. */
    readonly id: string
    /** Placeholder values for the view URL. */
    readonly params: Record<string, string>
}

/** Bounded explain tool input parameters. */
export interface ExplainToolInput {
    /** Concept or keyword term to explain. */
    readonly term: string
}

/** Bounded case tool input parameters. */
export interface CaseIdToolInput {
    /** Case slug identifier. */
    readonly id: string
}

/** Bounded hint tool input parameters. */
export interface HintToolInput {
    /** Case slug identifier. */
    readonly caseId: string
    /** Hint level (1 to 3). */
    readonly level: number
}

/** Input schema for the `inspect` MCP tool. */
export const INSPECT_TOOL_SCHEMA: z.ZodType<InspectToolInput> = z.object({
    id: z.string().min(1).max(64).describe("The view id"),
    params: z
        .record(z.string().max(64), z.string().max(256))
        .refine((entries) => Object.keys(entries).length <= 32)
        .default({})
        .describe("The values of the url's placeholders"),
})

/** Input schema for the `explain` MCP tool. */
export const EXPLAIN_TOOL_SCHEMA: z.ZodType<ExplainToolInput> = z.object({
    term: z.string().min(1).max(100),
})

/** Input schema for `case_run` and `case_status` MCP tools. */
export const CASE_ID_TOOL_SCHEMA: z.ZodType<CaseIdToolInput> = z.object({
    id: z.string().min(1).max(64),
})

/** Input schema for the `hint` MCP tool. */
export const HINT_TOOL_SCHEMA: z.ZodType<HintToolInput> = z.object({
    caseId: z.string().min(1).max(64),
    level: z.number().int().min(1).max(3),
})
