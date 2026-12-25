"use client"

import { useState } from "react"
import { navigation } from "@starci-next/i18n/navigation"
import { useLocale, useTranslations } from "next-intl"
import type {
    CourseCatalogGroupView,
    CourseCatalogLabels,
    CourseCatalogRoadmapView,
    CourseCatalogTab,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"
import { useSession } from "@/hooks/auth"
import { useSlotLabels } from "@/hooks/slot"
import { useQueryCourseConceptGraphSwr, useQueryCoursesSwr } from "@/hooks/swr"
import { staticsBase } from "@/modules/config"
import { APP_ROUTES, courseLessonPath, signInRedirectHref } from "@/modules/routes"
import {
    catalogSlot,
    firstMatchOf,
    foldSearch,
    groupsOf,
    isReady,
    lessonsOf,
    roadmapOf,
    tabOf,
} from "./courseCatalog.shared"
import { useCourseCatalogLabels } from "./useCourseCatalogLabels"

/** The catalog as the page draws it: the lessons that match the query by cluster and the concept map. */
export type CourseCatalogView = {
    readonly roadmap: CourseCatalogRoadmapView
    readonly groups: ReadonlyArray<CourseCatalogGroupView>
    readonly total: number
}

type CourseCatalogScreenPropsTabsItemsItem = { readonly id: CourseCatalogTab; readonly label: string }
type CourseCatalogScreenPropsTabs = { readonly label: string; readonly items: ReadonlyArray<CourseCatalogScreenPropsTabsItemsItem> }

type CourseCatalogScreenOn = {
    readonly retry: () => void
    readonly open: (nodeId: string) => void
    readonly selectTab: (tab: string) => void
    readonly select: (id: string | undefined) => void
    readonly search: (query: string) => void
}

type CourseCatalogScreenProps = {
    readonly slot: DataSlot<CourseCatalogView>
    readonly slotLabels: SlotLabels
    readonly labels: CourseCatalogLabels
    readonly pageHeading: string
    readonly pageSub: string
    readonly errorText: string
    readonly forbidden: string
    readonly upgrade: string
    readonly signIn: string
    readonly emptyText: string
    readonly emptyAction: string
    readonly homeHref: string
    readonly isGuest: boolean
    readonly plansHref: string
    readonly signInHref: string
    readonly tabs: CourseCatalogScreenPropsTabs
    readonly tab: CourseCatalogTab
    readonly selectedId: string | undefined
    readonly query: string
}

/** The Essentials catalog as the screen draws it. */
export type CourseCatalogScreen = {
    readonly props: CourseCatalogScreenProps
    readonly on: CourseCatalogScreenOn
}

/** Reads the course catalog and the concept graph, and resolves their words once. */
export const useCourseCatalogScreen = (): CourseCatalogScreen => {
    const t = useTranslations("app.courseCatalog")
    const labels = useCourseCatalogLabels()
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
    const [query, setQuery] = useState("")
    const slot: DataSlot<CourseCatalogView> = isGuest
        ? { isForbidden: true as const }
        : catalogSlot(
              { data: courses.data, error: courses.error, isLoading: courses.isLoading || session.status === "unknown", isValidating: courses.isValidating },
              { data: graph.data, error: graph.error, isLoading: graph.isLoading, isValidating: graph.isValidating },
              (read, drawn) => {
                  const lessons = lessonsOf(read, drawn, locale)
                  return {
                      roadmap: roadmapOf(drawn, lessons, locale),
                      groups: groupsOf(lessons, drawn, query, t("clusterOther"), staticsBase(), locale),
                      total: lessons.length,
                  }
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
            labels,
            pageHeading: t("pageHeading"),
            pageSub: t("pageSub"),
            errorText: t("error"),
            forbidden: isGuest ? t("forbiddenGuest") : t("forbiddenPremium"),
            upgrade: t("upgrade"),
            signIn: t("signIn"),
            emptyText: t("emptyText"),
            emptyAction: t("emptyAction"),
            homeHref: APP_ROUTES.home,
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
            query,
        },
        on: {
            retry: () => {
                void courses.mutate()
                void graph.mutate()
            },
            open,
            selectTab: (key) => setTab(tabOf(key)),
            select: setSelectedId,
            search: (next) => {
                setQuery(next)
                const match = firstMatchOf(graph.data, next)
                if (match !== undefined) setSelectedId(match)
                else if (foldSearch(next) === "") setSelectedId(undefined)
            },
        },
    }
}
