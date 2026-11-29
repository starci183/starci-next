"use client"

import { useState } from "react"
import { navigation } from "@starci-next/i18n/navigation"
import { useLocale, useTranslations } from "next-intl"
import type {
    CourseCatalogLabels,
    CourseCatalogLessonView,
    CourseCatalogRoadmapView,
    CourseCatalogTab,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"
import { useSession } from "@/hooks/auth"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryCourseConceptGraphSwr, useQueryCoursesSwr, type CourseConceptGraphRead, type CoursesRead } from "@/hooks/swr"
import { localized } from "@/modules/course-lesson"
import { isConceptGraphNotFound } from "@/modules/failure"
import { APP_ROUTES, courseLessonPath, signInRedirectHref } from "@/modules/routes"

/** The catalog as the page draws it: the lessons in teaching order (the "lessons" tab) and the concept map (the "map" tab). */
export type CourseCatalogView = {
    readonly roadmap: CourseCatalogRoadmapView
    readonly lessons: ReadonlyArray<CourseCatalogLessonView>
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
        /** The page tabs: the lessons, then the map. */
        readonly tabs: { readonly label: string; readonly items: ReadonlyArray<{ readonly id: CourseCatalogTab; readonly label: string }> }
        /** The view on screen. */
        readonly tab: CourseCatalogTab
        /** The concept selected on the map. */
        readonly selectedId: string | undefined
    }
    readonly on: {
        readonly retry: () => void
        /** Opens the lesson of a ready concept of the map. */
        readonly open: (nodeId: string) => void
        /** Switches the page tab. */
        readonly selectTab: (tab: string) => void
        /** Selects a concept on the map (undefined clears it). */
        readonly select: (id: string | undefined) => void
    }
}

/** One concept of the graph as the door answers it. */
type GraphNode = CourseConceptGraphRead["nodes"][number]

/** The graph a catalog draws while no graph is live (COURSE_CONCEPT_GRAPH_NOT_FOUND): no cluster and no concept, the map's empty line. */
const EMPTY_GRAPH: CourseConceptGraphRead = { clusters: [], nodes: [] }

/** The catalog's order: the concept graph's teaching order the server sends (it sorts too); a course without one last, then by id. */
const byOrder = (a: CoursesRead[number], b: CoursesRead[number]): number => {
    const left = a.order ?? Number.POSITIVE_INFINITY
    const right = b.order ?? Number.POSITIVE_INFINITY
    if (left !== right) return left < right ? -1 : 1
    return a.courseId.localeCompare(b.courseId)
}

/** A cluster's English name: titles are English everywhere (essentials rule 9, owner 2026-11-29 "title 100% eng"); Vietnamese only for an older graph that words none. */
const clusterNameOf = (cluster: CourseConceptGraphRead["clusters"][number]): string => cluster.name.en ?? cluster.name.vi

/** The concept a lesson teaches on the graph: the concept that names the lesson, else the concept of its id; undefined when the graph draws neither. */
const nodeOf = (lessonId: string, concept: string, nodes: ReadonlyArray<GraphNode>): GraphNode | undefined =>
    nodes.find((node) => node.lessonId === lessonId) ?? nodes.find((node) => node.id === concept)

/**
 * The lessons of the catalog as rows, numbered through in teaching order. A course of one lesson words its row with the course's title
 * and description (the course is the lesson); a lesson among several takes its own title, else its concept's term. Each row carries its
 * concept's cluster (English) and the English terms of what its concept requires, and links to the lesson's intro page once it has a lab.
 */
const lessonsOf = (read: CoursesRead, graph: CourseConceptGraphRead, locale: string): ReadonlyArray<CourseCatalogLessonView> => {
    const clusters = new Map(graph.clusters.map((cluster) => [cluster.id, clusterNameOf(cluster)] as const))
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
            return {
                id: lesson.lessonId,
                position,
                title: single && courseTitle !== "" ? courseTitle : fallback,
                description: description === "" ? undefined : description,
                cluster: node === undefined ? undefined : clusters.get(node.clusterId),
                requires: node === undefined ? [] : node.requires.flatMap((id) => terms.get(id) ?? []),
                href: lesson.available ? courseLessonPath(course.courseId, lesson.lessonId, "intro") : undefined,
            }
        }),
    )
}

/** True when the concept's lesson can be opened: a live lab of a lesson a live course holds. */
const isReady = (node: GraphNode): boolean => node.available && node.lessonId !== null && node.courseId !== null

/**
 * The concept map: the clusters as lanes in drawing order, named in English; an item per concept named by its English term, a `pattern`
 * drawn as a pattern and every other kind as a concept, its one sentence as the detail card's description; a directed link per `requires`
 * edge (learn `from` before `to`). A ready concept carries its lesson's number (the same number the lessons tab shows) and opens its
 * lesson; every other one is coming soon (disabled).
 */
const roadmapOf = (graph: CourseConceptGraphRead, lessons: ReadonlyArray<CourseCatalogLessonView>): CourseCatalogRoadmapView => {
    const numbers = new Map(lessons.map((lesson) => [lesson.id, lesson.position] as const))
    return {
        clusters: graph.clusters.map((cluster) => ({ id: cluster.id, name: clusterNameOf(cluster) })),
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

/** The tab a key names: the map, else the lessons. */
const tabOf = (key: string): CourseCatalogTab => (key === "map" ? "map" : "lessons")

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
    return "items" in view && view.items.lessons.length === 0 && view.items.roadmap.items.length === 0 ? { isEmpty: true } : view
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
    const [tab, setTab] = useState<CourseCatalogTab>("lessons")
    const [selectedId, setSelectedId] = useState<string | undefined>(undefined)
    const slot: DataSlot<CourseCatalogView> = isGuest
        ? { isForbidden: true as const }
        : catalogSlot(
              { data: courses.data, error: courses.error, isLoading: courses.isLoading || session.status === "unknown", isValidating: courses.isValidating },
              { data: graph.data, error: graph.error, isLoading: graph.isLoading, isValidating: graph.isValidating },
              (read, drawn) => {
                  const lessons = lessonsOf(read, drawn, locale)
                  return { roadmap: roadmapOf(drawn, lessons), lessons }
              },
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
                requires: (names) => t("lessonRequires", { names }),
                moreOnMap: (count) => t("moreOnMap", { count }),
                seeMap: t("seeMap"),
                map: {
                    label: t("mapLabel"),
                    words: {
                        cluster: t("mapCluster"),
                        step: (step) => t("mapStep", { step }),
                        count: (ready, total) => t("mapCount", { ready, total }),
                        requires: t("mapLegendRequires"),
                        unlocks: t("mapUnlocks"),
                        none: t("mapNone"),
                        open: t("mapOpen"),
                        soon: t("soon"),
                        hint: t("mapHint"),
                        readyOnly: t("mapReadyOnly"),
                        all: t("mapAll"),
                    },
                    kindLabels: { concept: t("mapKindConcept"), pattern: t("mapKindPattern") },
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
            tabs: {
                label: t("tabsLabel"),
                items: [
                    { id: "lessons", label: t("tabLessons") },
                    { id: "map", label: t("tabMap") },
                ],
            },
            tab,
            selectedId,
        },
        on: {
            retry: () => {
                void courses.mutate()
                void graph.mutate()
            },
            open,
            selectTab: (key) => setTab(tabOf(key)),
            select: setSelectedId,
        },
    }
}
