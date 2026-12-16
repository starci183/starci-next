import { z } from "zod"

/** The schema id of the Essentials concept graph file. */
export const CONCEPT_GRAPH_SCHEMA_ID: string = "starci-next-seed-standard/essentials-concept-graph@1"

/** One concept of the graph. */
export interface ConceptNode {
    /** Unique concept slug. */
    readonly id: string
    /** English term. */
    readonly term: string
    /** Optional Vietnamese name. */
    readonly vi?: string | undefined
    /** Optional concept kind. */
    readonly kind?: string | undefined
    /** One-line description. */
    readonly oneLine: string
    /** Prerequisite concept ids. */
    readonly requires: ReadonlyArray<string>
    /** Searchable keywords. */
    readonly keywords: ReadonlyArray<string>
}

/** The Essentials concept graph in teaching order. */
export interface ConceptGraph {
    /** Schema identifier. */
    readonly schema: "starci-next-seed-standard/essentials-concept-graph@1"
    /** Ordered concept nodes. */
    readonly nodes: ReadonlyArray<ConceptNode>
}

/** One concept node in `concepts.yaml`. */
export const CONCEPT_NODE_SCHEMA: z.ZodType<ConceptNode> = z.object({
    id: z.string().min(1).max(128),
    term: z.string().min(1).max(256),
    vi: z.string().min(1).max(256).optional(),
    kind: z.string().max(64).optional(),
    oneLine: z.string().min(1).max(1000),
    requires: z.array(z.string().max(128)).max(64).default([]),
    keywords: z.array(z.string().max(128)).max(128).default([]),
})

/** The full Essentials concept graph schema. */
export const CONCEPT_GRAPH_SCHEMA: z.ZodType<ConceptGraph> = z.object({
    schema: z.literal("starci-next-seed-standard/essentials-concept-graph@1"),
    nodes: z.array(CONCEPT_NODE_SCHEMA).min(1).max(512),
})
