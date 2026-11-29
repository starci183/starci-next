/** The `schema` of the one concept graph record of the seed standard (set `essentials-concept-graph`). */
export const COURSE_CONCEPT_GRAPH_SCHEMA = "starci-next-seed-standard/essentials-concept-graph-set@1"

/** The key of that record: one graph for the whole Essentials catalog. */
export const COURSE_CONCEPT_GRAPH_KEY = "essentials"

/** A name of the graph in Vietnamese, and in English when the graph words one (every cluster carries both since 2026-11-29). */
export interface CourseConceptName {
    /** Vietnamese. */
    readonly vi: string
    /** English, or null when the graph has none. */
    readonly en: string | null
}

/** One cluster (layer) of the concept graph, in drawing order. */
export interface CourseConceptClusterView {
    /** The cluster id, a slug. */
    readonly id: string
    /** The cluster name. */
    readonly name: CourseConceptName
    /** Whether the lessons of the cluster are open without Premium (the record's `free`; absent reads as false). */
    readonly free: boolean
}

/** One bubble of the concept graph, in teaching order. */
export interface CourseConceptNodeView {
    /** The concept id, a slug: the `concept` a course lesson names. */
    readonly id: string
    /** The English term developers use. */
    readonly term: string
    /** What kind of bubble it is, as the graph words it: concept, pattern, trade-off or keyword. */
    readonly kind: string
    /** The id of the cluster it stands in. */
    readonly clusterId: string
    /** The one sentence of what the concept does, in Vietnamese (the graph's `oneLine`), or null when the graph words none. */
    readonly summary: string | null
    /** The ids of the bubbles it builds on, each standing before it in teaching order. */
    readonly requires: ReadonlyArray<string>
    /** The lesson that teaches it, or null when the graph names none yet. */
    readonly lessonId: string | null
    /** The live course whose lessons hold that lesson, or null when no live course names it. */
    readonly courseId: string | null
    /** Whether a lab record of that lesson is live (the catalog's `available`); false without a lesson. */
    readonly available: boolean
}

/** The concept graph as the Essentials catalog draws it: the clusters and the bubbles. */
export interface CourseConceptGraphView {
    /** The clusters in drawing order. */
    readonly clusters: ReadonlyArray<CourseConceptClusterView>
    /** The bubbles in teaching order. */
    readonly nodes: ReadonlyArray<CourseConceptNodeView>
}
