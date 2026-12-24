"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useLocale, useTranslations } from "next-intl"
import { useState } from "react"
import { pageNoticesOf } from "@/hooks/harnessPage"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessBuildsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES, harnessBuildPath } from "@/modules/routes"
import type { DataSlot, SlotLabels, HarnessPageEmpty, HarnessPageFailure } from "@/modules/types"
import { harnessHeaderOf, useHarnessCommonLabels } from "@/hooks/harness"

/** Where a build stands: every stage proved, some stage run on the learner's machine, or not begun. */
export type HarnessBuildStatus = "proved" | "practising" | "todo"

/** The filter ids of the list, "all" first. */
export type HarnessBuildFilter = "all" | HarnessBuildStatus

/** One tab of the status filter. */
export type HarnessBuildFilterTab = { readonly id: HarnessBuildFilter; readonly label: string; readonly count: number }

/** One build as the list of part 1 draws it. */
export type HarnessBuildItemView = {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly keys: string
    readonly practising: string
    readonly proved: string
    /** The word of the chip of a build with every stage proved. */
    readonly done: string
    /** The word of the chip of a build under way. */
    readonly underWay: string
    readonly isDone: boolean
    readonly status: HarnessBuildStatus
    readonly href: string
}

/** The words of the list of builds. */
export type HarnessBuildsLabels = {
    readonly listTitle: string
    readonly empty: string
    readonly noMatch: string
    readonly filterLabel: string
    readonly clearFilter: string
    readonly backLabel: string
}

type HarnessBuildsScreenOn = { readonly retry: () => void; readonly filter: (id: string) => void }

type HarnessBuildsScreenProps = {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<ReadonlyArray<HarnessBuildItemView>>
    readonly placeholder: ReadonlyArray<HarnessBuildItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessBuildsLabels
    readonly filter: HarnessBuildFilter
    readonly tabs: ReadonlyArray<HarnessBuildFilterTab>
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
    readonly pageEmpty: HarnessPageEmpty | undefined
}

/** The list of builds of part 1. */
export type HarnessBuildsScreen = {
    readonly props: HarnessBuildsScreenProps
    readonly on: HarnessBuildsScreenOn
}

/** The same-shape list the skeleton draws while the first read runs. */
const HARNESS_BUILDS_PLACEHOLDER: ReadonlyArray<HarnessBuildItemView> = [1, 2, 3].map((n) => ({
    id: `placeholder-${n}`,
    title: "",
    summary: "",
    keys: "",
    practising: "",
    proved: "",
    done: "",
    underWay: "",
    isDone: false,
    status: "todo" as const,
    href: `/${n}`,
}))

type StatusOfBuild = {
    readonly stageCount: number
    readonly provedStages: number
    readonly practisingStages: number
}

/** Where one build of the catalog stands. */
const statusOf = (build: StatusOfBuild): HarnessBuildStatus => {
    if (build.stageCount > 0 && build.provedStages === build.stageCount) return "proved"
    if (build.practisingStages > 0 || build.provedStages > 0) return "practising"
    return "todo"
}

/** The connected list of builds: reads the catalog and words each build with its e2e and stage counts. */
export const useHarnessBuildsScreen = (): HarnessBuildsScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.builds")
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const read = useQueryHarnessBuildsSwr(locale)
    const [filter, setFilter] = useState<HarnessBuildFilter>("all")
    useDocumentTitle(t("title"))
    const slot = settledListSlot(
        mapSlot(slotOfSwr(read), (builds) =>
            builds
                .map((build): HarnessBuildItemView => ({
                    id: build.id,
                    title: build.title,
                    summary: build.summary,
                    keys: build.keys.length === 0 ? "" : t("needsKey"),
                    practising: t("practising", { n: build.practisingStages, total: build.stageCount }),
                    proved: t("proved", { n: build.provedStages, total: build.stageCount }),
                    done: t("filter.proved"),
                    underWay: t("filter.practising"),
                    isDone: build.stageCount > 0 && build.provedStages === build.stageCount,
                    status: statusOf(build),
                    href: harnessBuildPath(build.id),
                }))
                .filter((item) => filter === "all" || item.status === filter),
        ),
    )
    const labelsForSlot = slotLabels(t("empty"), { title: t("errorTitle"), text: t("errorText") })
    const back = { label: t("backToHub"), href: HARNESS_ROUTES.hub }
    const notices = pageNoticesOf(slot, labelsForSlot, t("emptyText"), () => void read.mutate(), back, filter !== "all")
    const tabs = (["all", "practising", "proved", "todo"] as const).map((id) => ({
        id,
        label: t(`filter.${id}`),
        count: read.data === undefined ? 0 : read.data.filter((build) => id === "all" || statusOf(build) === id).length,
    }))
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "build",
                title: t("title"),
                description: t("description"),
                trail: [],
            }),
            slot,
            placeholder: HARNESS_BUILDS_PLACEHOLDER,
            slotLabels: labelsForSlot,
            ...notices,
            labels: {
                listTitle: t("listTitle"),
                empty: t("empty"),
                noMatch: t("noMatch"),
                filterLabel: t("filterLabel"),
                clearFilter: t("clearFilter"),
                backLabel: t("backToHub"),
            },
            filter,
            backHref: HARNESS_ROUTES.hub,
            tabs,
        },
        on: {
            retry: () => void read.mutate(),
            filter: (id) => {
                if (id === "all" || id === "practising" || id === "proved" || id === "todo") setFilter(id)
            },
        },
    }
}
