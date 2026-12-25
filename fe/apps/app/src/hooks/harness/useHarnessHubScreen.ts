"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useLocale, useTranslations } from "next-intl"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessHubSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES, HARNESS_ROUTES } from "@/modules/routes"
import {
    HARNESS_PARTS,
    type DataSlot,
    type HarnessHubPartView,
    type HarnessPart,
    type HarnessTool,
    type SlotLabels,
} from "@/modules/types"
import { harnessHeaderOf, toolOf, type HarnessCommonLabels } from "./harness.shared"
import { useHarnessCommonLabels } from "./useHarnessCommonLabels"
import { useHarnessTool } from "./useHarnessTool"

/** One part of the harness as the hub's list draws it. */
export type HarnessPartRowView = {
    readonly id: HarnessPart
    readonly title: string
    readonly description: string
    /** The chips of what the part holds, joined into one line. */
    readonly topics: string
    /** How much the part holds, in words; empty when the ribbon of figures already says where the learner stands. */
    readonly progress: string
    readonly isDone: boolean
    readonly href: string
}

/** One figure of the ribbon: what it measures, its value and the total it counts towards ("/3"). */
export type HarnessFigureView = {
    readonly id: string
    readonly term: string
    readonly value: string
    readonly unit?: string
}

/** The hub as drawn: the ribbon of figures and the three parts. */
export type HarnessHubView = {
    readonly figures: ReadonlyArray<HarnessFigureView>
    readonly parts: ReadonlyArray<HarnessPartRowView>
}

/** The words of the hub. */
export type HarnessHubLabels = {
    readonly figuresLabel: string
    readonly partsTitle: string
    readonly partDone: string
    readonly toolTitle: string
    readonly toolDescription: string
    readonly empty: string
    readonly emptyText: string
    /** The one way on from an area with no part. */
    readonly emptyAction: string
    readonly emptyHref: string
    readonly open: string
}

type HarnessHubScreenPropsToolOptionsItem = { readonly id: string; readonly label: string }

type HarnessHubScreenOn = {
    readonly retry: () => void
    readonly chooseTool: (value: string) => void
}

type HarnessHubScreenProps = {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<HarnessHubView>
    readonly placeholder: HarnessHubView
    readonly slotLabels: SlotLabels
    readonly labels: HarnessHubLabels
    readonly common: HarnessCommonLabels
    readonly tool: HarnessTool
    readonly toolOptions: readonly [HarnessHubScreenPropsToolOptionsItem, HarnessHubScreenPropsToolOptionsItem]
}

/** The hub of the harness area. */
export type HarnessHubScreen = {
    readonly props: HarnessHubScreenProps
    readonly on: HarnessHubScreenOn
}

/** The same-shape hub the skeleton draws while the first read runs. */
const HARNESS_HUB_PLACEHOLDER: HarnessHubView = {
    figures: [1, 2, 3].map((n) => ({ id: `f${n}`, term: "", value: "" })),
    parts: HARNESS_PARTS.map((id, index) => ({
        id,
        title: "",
        description: "",
        topics: "",
        progress: "",
        isDone: false,
        href: `/${index}`,
    })),
}

const hubPartRowOf = (each: HarnessHubPartView, progress: string, topics: string): HarnessPartRowView => ({
    id: each.key,
    title: each.title,
    description: each.summary,
    topics,
    progress,
    isDone: each.total > 0 && each.done === each.total,
    href: HARNESS_ROUTES[each.key],
})

/** The connected hub: reads the catalog of the area, words the three parts with the learner's progress and holds the tool picker. */
export const useHarnessHubScreen = (): HarnessHubScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.hub")
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const read = useQueryHarnessHubSwr(locale)
    const { tool, choose } = useHarnessTool()
    useDocumentTitle(common.pageTitle)
    const slot = mapSlot(slotOfSwr(read), (hub): HarnessHubView => {
        const part = (key: HarnessPart): HarnessHubPartView | undefined => hub.find((each) => each.key === key)
        const build = part("build")
        const use = part("use")
        return {
            figures: [
                {
                    id: "builds",
                    term: t("figures.builds"),
                    value: String(build?.done ?? 0),
                    unit: `/${build?.total ?? 0}`,
                },
                { id: "practising", term: t("figures.practising"), value: String(build?.practising ?? 0) },
                { id: "checks", term: t("figures.checks"), value: String(use?.done ?? 0), unit: `/${use?.total ?? 0}` },
            ],
            parts: hub.map((each) =>
                hubPartRowOf(
                    each,
                    each.key === "docs" ? t("parts.docs.progress", { count: each.total }) : "",
                    t(`parts.${each.key}.topics`),
                ),
            ),
        }
    })
    return {
        props: {
            header: harnessHeaderOf(common, { active: "overview", title: t("title"), description: t("description") }),
            slot,
            placeholder: {
                ...HARNESS_HUB_PLACEHOLDER,
                figures: (["builds", "practising", "checks"] as const).map((id) => ({
                    id,
                    term: t(`figures.${id}`),
                    value: "",
                })),
            },
            slotLabels: slotLabels(t("empty"), { title: t("errorTitle"), text: t("errorText") }),
            labels: {
                figuresLabel: t("figuresLabel"),
                partsTitle: t("partsTitle"),
                partDone: t("partDone"),
                toolTitle: t("toolTitle"),
                toolDescription: t("toolDescription"),
                empty: t("empty"),
                emptyText: t("emptyText"),
                emptyAction: t("emptyAction"),
                emptyHref: APP_ROUTES.home,
                open: t("open"),
            },
            common,
            tool,
            toolOptions: [
                { id: "claude", label: common.tools.claude },
                { id: "codex", label: common.tools.codex },
            ],
        },
        on: {
            retry: () => void read.mutate(),
            chooseTool: (value) => choose(toolOf(value)),
        },
    }
}
