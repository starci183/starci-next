import { z } from "zod"
import { COURSE_CONCEPT_GRAPH_SCHEMA } from "./course-concept-graph.contracts"

const TEXT_MAX = 4000
const LIST_MAX = 500

/** Cluster entry in a concept graph record. */
export interface CourseConceptGraphClusterRecord {
    readonly id: string
    readonly vi: string
    readonly en?: string | undefined
    readonly free?: boolean | undefined
    readonly [key: string]: unknown
}

/** Node entry in a concept graph record. */
export interface CourseConceptGraphNodeRecord {
    readonly id: string
    readonly term: string
    readonly kind: string
    readonly cluster: string
    readonly requires: ReadonlyArray<string>
    readonly lesson?: string | null | undefined
    readonly oneLine?: string | undefined
    readonly [key: string]: unknown
}

/** The concept graph record, validated. */
export interface CourseConceptGraphRecord {
    readonly schema: typeof COURSE_CONCEPT_GRAPH_SCHEMA
    readonly clusters: ReadonlyArray<CourseConceptGraphClusterRecord>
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
