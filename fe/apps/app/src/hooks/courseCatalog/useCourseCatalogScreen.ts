"use client"

import { navigation } from "@starci-next/i18n/navigation"
import { useLocale, useTranslations } from "next-intl"
import type {
    CourseCatalogGroupView,
    CourseCatalogLabels,
    CourseCatalogLessonView,
    CourseCatalogRoadmapView,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"
import { useSession } from "@/hooks/auth"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryCourseConceptGraphSwr, useQueryCoursesSwr, type CourseConceptGraphRead, type CoursesRead } from "@/hooks/swr"
import { localized } from "@/modules/course-lesson"
import { isConceptGraphNotFound } from "@/modules/failure"
import { APP_ROUTES, courseLessonPath, signInRedirectHref } from "@/modules/routes"

/** The catalog as the page draws it: the bubble roadmap on top, the lessons grouped by cluster under it. */
export type CourseCatalogView = {
    readonly roadmap: CourseCatalogRoadmapView
    readonly groups: ReadonlyArray<CourseCatalogGroupView>
}

/** The Essentials catalog as the screen draws it. */
export type CourseCatalogScreen = {
    readonly props: {
        readonly slot: DataSlot<CourseCatalogView>
        readonly slotLabels: SlotLabels
        readonly labels: CourseCatalogLabels
        readonly pageHeading: string
        readonly pageSub: string
        readonly errorText: string
        readonly forbidden: string
        readonly upgrade: string
        readonly signIn: string
        readonly isGuest: boolean
        readonly plansHref: string
        readonly signInHref: string
    }
    readonly on: {
        readonly retry: () => void
        /** Opens the lesson of a ready bubble of the roadmap. */
        readonly open: (nodeId: string) => void
    }
}

/** One bubble of the graph as the door answers it. */
type GraphNode = CourseConceptGraphRead["nodes"][number]

/** The graph a catalog draws while no graph is live (COURSE_CONCEPT_GRAPH_NOT_FOUND): no cluster and no bubble, the map's empty line. */
const EMPTY_GRAPH: CourseConceptGraphRead = { clusters: [], nodes: [] }

/** The id of the group of the lessons no cluster of the graph names (a lesson the graph does not draw yet). */
const OTHER_GROUP = "other"

/** The catalog's order: the concept graph's teaching order the server sends (it sorts too); a course without one last, then by id. */
const byOrder = (a: CoursesRead[number], b: CoursesRead[number]): number => {
    const left = a.order ?? Number.POSITIVE_INFINITY
    const right = b.order ?? Number.POSITIVE_INFINITY
    if (left !== right) return left < right ? -1 : 1
    return a.courseId.localeCompare(b.courseId)
}

/** A lesson row with the concept it teaches, so the row finds its bubble when the graph names no lesson id for it. */
type PlacedLesson = { readonly row: CourseCatalogLessonView; readonly concept: string }

/**
 * The lessons of the catalog as rows, numbered through in teaching order. A course of one lesson words its row with the course's title
 * and description (the course is the lesson); a lesson among several takes its own title, else its concept's term. Each row links to the
 * lesson's intro page once it has a lab.
 */
const lessonsOf = (read: CoursesRead, locale: string): ReadonlyArray<PlacedLesson> => {
    let position = 0
    return [...read].sort(byOrder).flatMap((course) =>
        course.lessons.map((lesson) => {
            position += 1
            const single = course.lessons.length === 1
            const courseTitle = localized(course.title, locale)
            const lessonTitle = localized(lesson.title, locale)
            const description = single ? localized(course.description, locale) : ""
            const fallback = lessonTitle === "" ? lesson.conceptTerm : lessonTitle
            return {
                concept: lesson.concept,
                row: {
                    id: lesson.lessonId,
                    position,
                    title: single && courseTitle !== "" ? courseTitle : fallback,
                    englishName: single ? (course.title.en ?? "") : lesson.conceptTerm,
                    description: description === "" ? undefined : description,
                    href: lesson.available ? courseLessonPath(course.courseId, lesson.lessonId, "intro") : undefined,
                },
            }
        }),
    )
}

/** The cluster a lesson stands in: the bubble that names the lesson, else the bubble of its concept; undefined when the graph draws neither. */
const clusterOf = (placed: PlacedLesson, nodes: ReadonlyArray<GraphNode>): string | undefined =>
    (nodes.find((node) => node.lessonId === placed.row.id) ?? nodes.find((node) => node.id === placed.concept))?.clusterId

/**
 * The lessons grouped by cluster, in the clusters' drawing order, each group in teaching order; a cluster with no lesson is left out (it
 * lives on the map). Lessons the graph does not place close the list under the "other" group, so no lesson is ever lost.
 */
const groupsOf = (
    lessons: ReadonlyArray<PlacedLesson>,
    graph: CourseConceptGraphRead,
    locale: string,
    otherName: string,
): ReadonlyArray<CourseCatalogGroupView> => {
    const known = new Set(graph.clusters.map((cluster) => cluster.id))
    const placed = lessons.map((lesson) => {
        const cluster = clusterOf(lesson, graph.nodes)
        return { lesson, clusterId: cluster !== undefined && known.has(cluster) ? cluster : OTHER_GROUP }
    })
    const named = graph.clusters.map((cluster) => ({
        id: cluster.id,
        name: localized(cluster.name, locale),
        lessons: placed.filter((one) => one.clusterId === cluster.id).map((one) => one.lesson.row),
    }))
    const other = { id: OTHER_GROUP, name: otherName, lessons: placed.filter((one) => one.clusterId === OTHER_GROUP).map((one) => one.lesson.row) }
    return [...named, other].filter((group) => group.lessons.length > 0)
}

/** True when the bubble's lesson can be opened: a live lab of a lesson a live course holds. */
const isReady = (node: GraphNode): boolean => node.available && node.lessonId !== null && node.courseId !== null

/**
 * The bubble roadmap of the graph: the clusters in drawing order, named in the reader's language (the graph words no English yet, so
 * English falls back to Vietnamese); a bubble per node named by its English term, a `pattern` drawn as a pattern and every other kind as a
 * concept, weighted 1 plus the number of nodes that require it directly; a directed line per `requires` edge (learn `from` before `to`). A
 * ready bubble opens its lesson; every other one is coming soon (`stale`, muted and not clickable).
 */
const roadmapOf = (graph: CourseConceptGraphRead, locale: string): CourseCatalogRoadmapView => {
    const dependents = new Map<string, number>()
    for (const node of graph.nodes) for (const required of node.requires) dependents.set(required, (dependents.get(required) ?? 0) + 1)
    return {
        clusters: graph.clusters.map((cluster) => ({ id: cluster.id, name: localized(cluster.name, locale) })),
        items: graph.nodes.map((node) => ({
            id: node.id,
            name: node.term,
            kind: node.kind === "pattern" ? ("pattern" as const) : ("concept" as const),
            clusterId: node.clusterId,
            weight: 1 + (dependents.get(node.id) ?? 0),
            ...(isReady(node) ? { state: "ready" as const } : { state: "stale" as const, disabled: true as const }),
        })),
        links: graph.nodes.flatMap((node) => node.requires.map((required) => ({ from: required, to: node.id, directed: true as const }))),
    }
}

/**
 * The page's one slot: both reads settled, else loading, else the first failure (forbidden or error). A graph that is not live yet
 * (COURSE_CONCEPT_GRAPH_NOT_FOUND) is no failure: it is the empty graph. A catalog with no lesson and no bubble is the empty slot.
 */
const catalogSlot = (
    courses: { readonly data: CoursesRead | undefined; readonly error: unknown; readonly isLoading: boolean; readonly isValidating: boolean },
    graph: { readonly data: CourseConceptGraphRead | undefined; readonly error: unknown; readonly isLoading: boolean; readonly isValidating: boolean },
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
    return "items" in view && view.items.groups.length === 0 && view.items.roadmap.items.length === 0 ? { isEmpty: true } : view
}

/** Reads the course catalog and the concept graph, and resolves their words once. */
export const useCourseCatalogScreen = (): CourseCatalogScreen => {
    const t = useTranslations("app.courseCatalog")
    const locale = useLocale()
    const router = navigation.useRouter()
    const session = useSession()
    const isSignedIn = session.status === "signed-in"
    const courses = useQueryCoursesSwr(isSignedIn)
    const graph = useQueryCourseConceptGraphSwr(isSignedIn)
    const isGuest = session.status === "signed-out"
    const slotLabelsOf = useSlotLabels()
    const slot: DataSlot<CourseCatalogView> = isGuest
        ? { isForbidden: true as const }
        : catalogSlot(
              { data: courses.data, error: courses.error, isLoading: courses.isLoading || session.status === "unknown", isValidating: courses.isValidating },
              { data: graph.data, error: graph.error, isLoading: graph.isLoading, isValidating: graph.isValidating },
              (read, drawn) => ({ roadmap: roadmapOf(drawn, locale), groups: groupsOf(lessonsOf(read, locale), drawn, locale, t("otherGroup")) }),
          )
    const open = (nodeId: string): void => {
        const node = graph.data?.nodes.find((one) => one.id === nodeId)
        if (node === undefined || !isReady(node) || node.courseId === null || node.lessonId === null) return
        router.push(courseLessonPath(node.courseId, node.lessonId, "intro"))
    }
    return {
        props: {
            slot,
            slotLabels: slotLabelsOf(t("empty")),
            labels: {
                lessonsEmpty: t("lessonsEmpty"),
                soon: t("soon"),
                listLabel: t("listLabel"),
                map: {
                    label: t("mapLabel"),
                    zoomLabels: { zoomIn: t("mapZoomIn"), zoomOut: t("mapZoomOut"), fit: t("mapFit") },
                    kindLabels: { concept: t("mapKindConcept"), pattern: t("mapKindPattern") },
                    stateLabels: { ready: t("mapStateReady"), stale: t("soon") },
                    legend: [
                        { label: t("mapKindConcept"), kind: "concept" },
                        { label: t("mapKindPattern"), kind: "pattern" },
                        { label: t("mapLegendRequires"), directed: true },
                        { label: t("mapStateReady"), state: "ready" },
                        { label: t("soon"), state: "stale" },
                    ],
                    emptyLabel: t("mapEmpty"),
                },
            },
            pageHeading: t("pageHeading"),
            pageSub: t("pageSub"),
            errorText: t("error"),
            forbidden: isGuest ? t("forbiddenGuest") : t("forbiddenPremium"),
            upgrade: t("upgrade"),
            signIn: t("signIn"),
            isGuest,
            plansHref: APP_ROUTES.premium,
            signInHref: signInRedirectHref(APP_ROUTES.signIn, APP_ROUTES.essentials),
        },
        on: {
            retry: () => {
                void courses.mutate()
                void graph.mutate()
            },
            open,
        },
    }
}
