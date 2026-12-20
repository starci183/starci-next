import { z } from "zod"
import { COURSE_CONCEPT_GRAPH_SCHEMA } from "./course-concept-graph.contracts"

const TEXT_MAX = 4000
const LIST_MAX = 500

/** Cluster entry in a concept graph record. */
export interface CourseConceptGraphClusterRecord {
    /** The slug that nodes name in their cluster field to place themselves in this cluster. */
    readonly id: string
    /** The cluster's Vietnamese wording, required to be non-empty. */
    readonly vi: string
    /** The optional English wording of the cluster; a value that fails validation is dropped. */
    readonly en?: string | undefined
    /** Whether the cluster is free, so its lessons open without buying a course; absent or invalid counts as false. */
    readonly free?: boolean | undefined
    readonly [key: string]: unknown
}

/** Node entry in a concept graph record. */
export interface CourseConceptGraphNodeRecord {
    /** The slug identifying this concept node, which other nodes list in their requires field. */
    readonly id: string
    /** The concept's term as the graph words it, used as the node's label. */
    readonly term: string
    /** The category of the concept, stored as written and not checked against a fixed list. */
    readonly kind: string
    /** The slug of the cluster this node belongs to. */
    readonly cluster: string
    /** The slugs of the nodes this node needs learned first; each must appear earlier in the graph. */
    readonly requires: ReadonlyArray<string>
    /** The slug of the lesson that teaches this node, or null or absent when no lesson does. */
    readonly lesson?: string | null | undefined
    /** A one-sentence Vietnamese description of the concept; absent or invalid means the node has none. */
    readonly oneLine?: string | undefined
    readonly [key: string]: unknown
}

/** The concept graph record, validated. */
export interface CourseConceptGraphRecord {
    /** The schema tag that identifies this record format; it must equal the concept graph schema constant. */
    readonly schema: typeof COURSE_CONCEPT_GRAPH_SCHEMA
    /** The clusters of the graph, at least one, each with its own id. */
    readonly clusters: ReadonlyArray<CourseConceptGraphClusterRecord>
    /** The concept nodes of the graph, at least one. */
    readonly nodes: ReadonlyArray<CourseConceptGraphNodeRecord>
    readonly [key: string]: unknown
}

const slug = z
    .string()
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/u)

const clusterSchema = z.looseObject({
    id: slug,
    vi: z.string().min(1).max(TEXT_MAX),
    en: z.string().min(1).max(TEXT_MAX).optional().catch(undefined),
    free: z.boolean().optional().catch(undefined),
})

const nodeSchema = z.looseObject({
    id: slug,
    term: z.string().min(1).max(TEXT_MAX),
    kind: z.string().min(1).max(TEXT_MAX),
    cluster: slug,
    requires: z.array(slug).max(LIST_MAX),
    lesson: slug.nullable().optional(),
    oneLine: z.string().min(1).max(TEXT_MAX).optional().catch(undefined),
})

/** Schema for a concept graph record. */
export const conceptGraphRecordSchema: z.ZodType<CourseConceptGraphRecord> = z.looseObject({
    schema: z.literal(COURSE_CONCEPT_GRAPH_SCHEMA),
    clusters: z.array(clusterSchema).min(1).max(LIST_MAX),
    nodes: z.array(nodeSchema).min(1).max(LIST_MAX),
})
