import { z } from "zod"
import {
    COURSE_CONCEPT_GRAPH_KEY,
    COURSE_CONCEPT_GRAPH_SCHEMA,
    type CourseConceptGraphView,
    type CourseConceptNodeView,
} from "./course-concept-graph.contracts"
import { contentHashOf, courseLabVersionOf } from "./course-lab-record.policy"

const slug = z
    .string()
    .max(100)
    .regex(/^[a-z0-9][a-z0-9-]*$/u)

/**
 * One cluster of the graph: its id, its Vietnamese name, its English name (the catalog's title language; optional for an older graph) and
 * whether its lessons are free (owner 2026-11-29: a cluster carries `free`; absent or not a boolean reads as false, so the lessons need Premium).
 */
const cluster = z.looseObject({
    id: slug,
    vi: z.string().min(1),
    en: z.string().min(1).optional().catch(undefined),
    free: z.boolean().optional().catch(undefined),
})

/** One bubble of the graph. Loose, like the course record: the standard may add fields (`vi`, `oneLine`, `keywords`, `whereItLives`). */
const node = z.looseObject({
    id: slug,
    term: z.string().min(1),
    kind: z.string().min(1),
    cluster: slug,
    requires: z.array(slug),
    lesson: slug.nullable().optional(),
    /** The one sentence of what the concept does; a blank or missing one is no sentence. */
    oneLine: z.string().min(1).optional().catch(undefined),
})

/** The concept graph record of the seed standard, key `essentials`. */
const graphRecord = z.looseObject({
    schema: z.literal(COURSE_CONCEPT_GRAPH_SCHEMA),
    clusters: z.array(cluster).min(1),
    nodes: z.array(node).min(1),
})

/** The concept graph record, validated. */
export type CourseConceptGraphRecord = z.infer<typeof graphRecord>

/** Why a graph record was refused: its shape (or a broken graph) or its key. */
export type CourseConceptGraphRefusal = "COURSE_CONCEPT_GRAPH_INVALID" | "COURSE_KEY_MISMATCH"

/** The answer of the record check: the record, or the code that refuses it. */
export type CourseConceptGraphCheck =
    | { readonly ok: true; readonly record: CourseConceptGraphRecord }
    | { readonly ok: false; readonly refusal: CourseConceptGraphRefusal }

/**
 * True when the graph is whole: cluster ids and node ids are unique, every node stands in a cluster the graph has, and every `requires`
 * names a node that stands BEFORE it (the teaching order is a topological order, so the graph is a DAG and the page can draw it in one pass).
 */
const consistent = (record: CourseConceptGraphRecord): boolean => {
    const clusterIds = new Set(record.clusters.map((each) => each.id))
    if (clusterIds.size !== record.clusters.length) return false
    const before = new Set<string>()
    for (const each of record.nodes) {
        if (before.has(each.id) || !clusterIds.has(each.cluster)) return false
        if (!each.requires.every((need) => before.has(need))) return false
        before.add(each.id)
    }
    return true
}

/**
 * Judges the record a seed standard carries for the concept graph: its shape, a whole graph (see `consistent`), and the key equal to
 * `essentials` (any other key is refused, never renamed, as a course record whose key is not its id).
 */
export const conceptGraphRecordCheckOf = (key: string, value: unknown): CourseConceptGraphCheck => {
    const parsed = graphRecord.safeParse(value)
    if (!parsed.success || !consistent(parsed.data)) return { ok: false, refusal: "COURSE_CONCEPT_GRAPH_INVALID" }
    if (key !== COURSE_CONCEPT_GRAPH_KEY) return { ok: false, refusal: "COURSE_KEY_MISMATCH" }
    return { ok: true, record: parsed.data }
}

/** The SHA-256 (hex) of the canonical JSON of the record: the identity of its content. */
export const conceptGraphRecordHashOf = (record: CourseConceptGraphRecord): string => contentHashOf(record)

/** The version label of a record hash: its head, the same label a lab or course version carries. */
export const conceptGraphRecordVersionOf = (hash: string): string => courseLabVersionOf(hash)

/**
 * The graph as the catalog draws it. Each bubble's lesson is joined to the live course whose lessons hold it (`courseOf`, lesson id ->
 * course id) and marked available when a lab record of that lesson is live (`liveLabs`), the same rule the catalog's lessons follow
 * (essentials rule 8). A bubble without a lesson has no course and is never available.
 */
export const conceptGraphViewOf = (
    record: CourseConceptGraphRecord,
    courseOf: ReadonlyMap<string, string>,
    liveLabs: ReadonlySet<string>,
): CourseConceptGraphView => ({
    clusters: record.clusters.map((each) => ({
        id: each.id,
        name: { vi: each.vi, en: each.en ?? null },
        free: each.free === true,
    })),
    nodes: record.nodes.map((each): CourseConceptNodeView => {
        const lessonId = each.lesson ?? null
        return {
            id: each.id,
            term: each.term,
            kind: each.kind,
            clusterId: each.cluster,
            summary: each.oneLine ?? null,
            requires: [...each.requires],
            lessonId,
            courseId: lessonId === null ? null : (courseOf.get(lessonId) ?? null),
            available: lessonId !== null && liveLabs.has(lessonId),
        }
    }),
})

/**
 * The lessons the graph makes free (owner 2026-11-29): every lesson a node names whose node stands in a cluster marked `free`. Its lab doors
 * skip the Premium question; a lesson in any other cluster, or one the graph does not place, keeps the Premium rule of its part.
 */
export const conceptGraphFreeLessonsOf = (record: CourseConceptGraphRecord): ReadonlySet<string> => {
    const freeClusters = new Set(record.clusters.filter((each) => each.free === true).map((each) => each.id))
    return new Set(
        record.nodes.flatMap((each) =>
            each.lesson !== undefined && each.lesson !== null && freeClusters.has(each.cluster) ? [each.lesson] : [],
        ),
    )
}
