import { z } from "zod"

type LocaleEnumMap = {
    readonly vi: "vi"
    readonly en: "en"
}

type PartEnumMap = {
    readonly "1-essential": "1-essential"
    readonly "2-source": "2-source"
    readonly "3-scenarios": "3-scenarios"
    readonly "4-apply": "4-apply"
    readonly "5-patterns": "5-patterns"
}

type SearchModeEnumMap = {
    readonly semantic: "semantic"
    readonly keyword: "keyword"
}

/** Bounded lesson id slug accepted by MCP tools and prompts. */
export const MCP_LESSON_ID_SCHEMA: z.ZodString = z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]{0,99}$/u)
    .describe("The lesson id, a slug such as request-response-lifecycle")

/** Locale accepted by MCP tools. */
export const MCP_LOCALE_SCHEMA: z.ZodDefault<z.ZodEnum<LocaleEnumMap>> = z
    .enum(["vi", "en"])
    .default("vi")
    .describe("The language of the lesson text")

/** Optional locale accepted by MCP prompts. */
export const MCP_PROMPT_LOCALE_SCHEMA: z.ZodOptional<z.ZodEnum<LocaleEnumMap>> = z.enum(["vi", "en"]).optional()

/** Essentials lesson part accepted by the lesson tool. */
export const MCP_PART_SCHEMA: z.ZodEnum<PartEnumMap> = z
    .enum(["1-essential", "2-source", "3-scenarios", "4-apply", "5-patterns"])
    .describe(
        "One part of an Essentials lesson: 1-essential (Opener), 2-source (Core), 3-scenarios (Scenarios), 4-apply (Challenges) or 5-patterns (Patterns)",
    )

/** Bounded slug accepted for scenario and guard ids. */
export const MCP_SLUG_SCHEMA: z.ZodString = z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-z0-9][a-z0-9-]{0,63}$/u)

/** Bounded invariant id accepted by the explain_invariant prompt. */
export const MCP_INVARIANT_SCHEMA: z.ZodString = z
    .string()
    .min(1)
    .max(32)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/u)

/** Bounded query string accepted by search tools. */
export const MCP_QUERY_SCHEMA: z.ZodString = z.string().min(1).max(300)

/** Search mode accepted by search tools. */
export const MCP_SEARCH_MODE_SCHEMA: z.ZodDefault<z.ZodEnum<SearchModeEnumMap>> = z
    .enum(["semantic", "keyword"])
    .default("semantic")

/** Bounded section index accepted by lesson_section. */
export const MCP_SECTION_NUMBER_SCHEMA: z.ZodNumber = z.number().int().min(1).max(200)

/** Bounded file path accepted by read_file. */
export const MCP_FILE_PATH_SCHEMA: z.ZodString = z.string().min(1).max(300)

/** Bounded 1-based line number accepted by read_file. */
export const MCP_LINE_NUMBER_SCHEMA: z.ZodOptional<z.ZodNumber> = z.number().int().min(1).max(1_000_000).optional()

/** Bounded guard override list accepted by request_run. */
export const MCP_GUARDS_OFF_SCHEMA: z.ZodDefault<z.ZodArray<z.ZodString>> = z
    .array(MCP_SLUG_SCHEMA)
    .max(8)
    .default([])
    .describe("Guard ids to switch off for this run")
