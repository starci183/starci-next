import {
    categoryArt,
    type CourseCatalogGroupView,
    type CourseCatalogLessonView,
    type CourseCatalogProgressView,
    type CourseCatalogRoadmapView,
    type CourseCatalogTab,
    type DataSlot,
} from "@starci-next/ui"
import { mapSlot, slotOfSwr } from "@/hooks/slot"
import type { CourseConceptGraphRead, CoursesRead } from "@/hooks/swr"
import { localized } from "@/modules/course-lesson"
import { isConceptGraphNotFound } from "@/modules/failure"
import { courseLessonPath } from "@/modules/routes"
import type { CourseCatalogView } from "./useCourseCatalogScreen"

type GraphNode = CourseConceptGraphRead["nodes"][number]
type PlacedLesson = { readonly view: CourseCatalogLessonView; readonly clusterId: string | undefined }

const EMPTY_GRAPH: CourseConceptGraphRead = { clusters: [], nodes: [] }

const byOrder = (a: CoursesRead[number], b: CoursesRead[number]): number => {
    const left = a.order ?? Number.POSITIVE_INFINITY
    const right = b.order ?? Number.POSITIVE_INFINITY
    if (left !== right) return left < right ? -1 : 1
    return a.courseId.localeCompare(b.courseId)
}

const clusterNameOf = (cluster: CourseConceptGraphRead["clusters"][number], locale: string): string =>
    localized(cluster.name, locale)

const nodeOf = (lessonId: string, concept: string, nodes: ReadonlyArray<GraphNode>): GraphNode | undefined =>
    nodes.find((node) => node.lessonId === lessonId) ?? nodes.find((node) => node.id === concept)

const progressStateOf = (state: string): CourseCatalogProgressView["state"] => {
    if (state === "DONE") return "done"
    if (state === "IN_PROGRESS") return "inProgress"
    return "notStarted"
}

const progressOf = (
    progress: CoursesRead[number]["lessons"][number]["progress"],
): CourseCatalogProgressView | undefined => {
    if (progress === null) return undefined
    return { state: progressStateOf(progress.state), passed: progress.passed, total: progress.total }
}

/** Builds the numbered catalog lesson rows placed into their concept-graph clusters. */
export const lessonsOf = (
    read: CoursesRead,
    graph: CourseConceptGraphRead,
    locale: string,
): ReadonlyArray<PlacedLesson> => {
    const terms = new Map(graph.nodes.map((node) => [node.id, node.term] as const))
    let position = 0
    return [...read].sort(byOrder).flatMap((course) =>
        course.lessons.map((lesson) => {
            position += 1
            const single = course.lessons.length === 1
            const courseTitle = localized(course.title, locale)
            const lessonTitle = localized(lesson.title, locale)
            const description = single ? localized(course.description, locale) : ""
            const fallback = lessonTitle === "" ? lesson.conceptTerm : lessonTitle
            const node = nodeOf(lesson.lessonId, lesson.concept, graph.nodes)
            const view: CourseCatalogLessonView = {
                id: lesson.lessonId,
                position,
                title: single && courseTitle !== "" ? courseTitle : fallback,
                description: description === "" ? undefined : description,
                requires: node === undefined ? [] : node.requires.flatMap((id) => terms.get(id) ?? []),
                progress: lesson.available ? progressOf(lesson.progress) : undefined,
                href: lesson.available ? courseLessonPath(course.courseId, lesson.lessonId, "intro") : undefined,
            }
            return { view, clusterId: node?.clusterId }
        }),
    )
}

/** Normalizes text for case- and diacritic-insensitive catalog search. */
export const foldSearch = (text: string): string =>
    text
        .normalize("NFD")
        .replaceAll(/\p{M}/gu, "")
        .replaceAll(String.fromCodePoint(0x111), "d")
        .replaceAll(String.fromCodePoint(0x110), "d")
        .toLowerCase()
        .trim()

const matches = (query: string, texts: ReadonlyArray<string>): boolean =>
    query === "" || texts.some((text) => foldSearch(text).includes(query))

/** Groups matching catalog lessons by concept-graph cluster plus an Other bucket. */
export const groupsOf = (
    lessons: ReadonlyArray<PlacedLesson>,
    graph: CourseConceptGraphRead,
    query: string,
    otherTitle: string,
    base: string,
    locale: string,
): ReadonlyArray<CourseCatalogGroupView> => {
    const folded = foldSearch(query)
    const known = new Set(graph.clusters.map((cluster) => cluster.id))
    const nameOf = new Map(graph.clusters.map((cluster) => [cluster.id, clusterNameOf(cluster, locale)] as const))
    const hit = (lesson: PlacedLesson): boolean =>
        matches(folded, [
            lesson.view.title,
            lesson.view.description ?? "",
            lesson.clusterId === undefined ? "" : (nameOf.get(lesson.clusterId) ?? ""),
            ...lesson.view.requires,
        ])
    const artOf = (id: string, alt: string): CourseCatalogGroupView["art"] => {
        const asset = categoryArt(id)
        return asset === undefined ? undefined : { asset, base, alt }
    }
    const clustered = graph.clusters.map((cluster) => ({
        id: cluster.id,
        title: clusterNameOf(cluster, locale),
        free: cluster.free,
        art: artOf(cluster.id, clusterNameOf(cluster, locale)),
        lessons: lessons.filter((lesson) => lesson.clusterId === cluster.id && hit(lesson)).map((lesson) => lesson.view),
    }))
    const other = lessons.filter((lesson) => (lesson.clusterId === undefined || !known.has(lesson.clusterId)) && hit(lesson))
    return [
        ...clustered,
        { id: "other", title: otherTitle, free: undefined, art: undefined, lessons: other.map((lesson) => lesson.view) },
    ].filter((group) => group.lessons.length > 0)
}

/** Finds the first concept node matching the search query in teaching order. */
export const firstMatchOf = (graph: CourseConceptGraphRead | undefined, query: string): string | undefined => {
    const folded = foldSearch(query)
    if (folded === "" || graph === undefined) return undefined
    return graph.nodes.find((node) => foldSearch(node.term).includes(folded))?.id
}

/** True when a concept node has an available lesson that can be opened. */
export const isReady = (node: GraphNode): boolean => node.available && node.lessonId !== null && node.courseId !== null

/** Builds the concept roadmap view from the graph and numbered lessons. */
export const roadmapOf = (
    graph: CourseConceptGraphRead,
    lessons: ReadonlyArray<PlacedLesson>,
    locale: string,
): CourseCatalogRoadmapView => {
    const numbers = new Map(lessons.map((lesson) => [lesson.view.id, lesson.view.position] as const))
    return {
        clusters: graph.clusters.map((cluster) => ({ id: cluster.id, name: clusterNameOf(cluster, locale) })),
        items: graph.nodes.map((node) => {
            const number = isReady(node) && node.lessonId !== null ? numbers.get(node.lessonId) : undefined
            return {
                id: node.id,
                name: node.term,
                kind: node.kind === "pattern" ? ("pattern" as const) : ("concept" as const),
                clusterId: node.clusterId,
                weight: 1,
                ...(node.summary === null ? {} : { description: node.summary }),
                ...(number === undefined ? { disabled: true as const } : { number }),
            }
        }),
        links: graph.nodes.flatMap((node) => node.requires.map((required) => ({ from: required, to: node.id, directed: true as const }))),
    }
}

/** Maps a tab key to a valid course catalog tab. */
export const tabOf = (key: string): CourseCatalogTab => (key === "map" ? "map" : "lessons")

type CatalogSlotCourses = { readonly data: CoursesRead | undefined; readonly error: unknown; readonly isLoading: boolean; readonly isValidating: boolean }
type CatalogSlotGraph = { readonly data: CourseConceptGraphRead | undefined; readonly error: unknown; readonly isLoading: boolean; readonly isValidating: boolean }

/** Combines the courses and concept-graph SWR reads into a single catalog data slot. */
export const catalogSlot = (
    courses: CatalogSlotCourses,
    graph: CatalogSlotGraph,
    toView: (courses: CoursesRead, graph: CourseConceptGraphRead) => CourseCatalogView,
): DataSlot<CourseCatalogView> => {
    const notLive = graph.data === undefined && isConceptGraphNotFound(graph.error)
    const graphData = notLive ? EMPTY_GRAPH : graph.data
    const both = courses.data !== undefined && graphData !== undefined ? { courses: courses.data, graph: graphData } : undefined
    const slot = slotOfSwr({
        data: both,
        error: courses.error ?? (notLive ? undefined : graph.error),
        isLoading: courses.isLoading || graph.isLoading,
        isValidating: courses.isValidating || graph.isValidating,
    })
    const view = mapSlot(slot, (read) => toView(read.courses, read.graph))
    return "items" in view && view.items.total === 0 && view.items.roadmap.items.length === 0 ? { isEmpty: true } : view
}
