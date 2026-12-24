"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { navigation } from "@starci-next/i18n/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { pageFailureOf } from "@/hooks/harnessPage"
import { otherToolOf, toolOf, harnessHeaderOf, outlineOf, useHarnessCommonLabels, useHarnessTool, type HarnessCommonLabels } from "@/hooks/harness"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessGuideSwr, useQueryHarnessGuidesSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { doctorCommandOf } from "@/modules/harness-view"
import { HARNESS_ROUTES, harnessGuidePath } from "@/modules/routes"
import {
    HARNESS_TOOLS,
    type DataSlot,
    type HarnessGuideNavItem,
    type HarnessGuidePageView,
    type HarnessGuideView,
    type HarnessTool,
    type HarnessPageFailure,
    type SlotLabels,
} from "@/modules/types"
import { HARNESS_DOCTOR_PLACEHOLDER, doctorPanelOf, type HarnessUseWords } from "./harnessUse.shared"

/** The words of the guide page. */
export type HarnessGuideLabels = {
    readonly navTitle: string
    readonly navEmpty: string
    readonly outlineTitle: string
    readonly outlineEmpty: string
    readonly toolDescription: string
    readonly doctorTitle: string
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
    readonly doctorEmpty: string
    readonly toolTitle: string
    readonly backLabel: string
}

type HarnessGuideScreenPropsToolOptionsItem = { readonly id: string; readonly label: string }

type HarnessGuideScreenOn = {
        readonly retryGuide: () => void
        readonly chooseTool: (value: string) => void
    }

type HarnessGuideScreenProps = {
        readonly header: PageHeaderContent
        readonly guide: DataSlot<HarnessGuidePageView>
        readonly guidePlaceholder: HarnessGuidePageView
        readonly guides: ReadonlyArray<HarnessGuideNavItem>
        readonly slotLabels: SlotLabels
        readonly labels: HarnessGuideLabels
        readonly common: HarnessCommonLabels
        readonly toolOptions: ReadonlyArray<HarnessGuideScreenPropsToolOptionsItem>
        /** Where the way back of a guide that could not be read leads. */
        readonly backHref: string
        readonly pageNotice: HarnessPageFailure | undefined
    }

/** The guide page. */
export type HarnessGuideScreen = {
    readonly props: HarnessGuideScreenProps
    readonly on: HarnessGuideScreenOn
}

/** The same-shape guide the skeleton draws while the first read runs. */
const HARNESS_GUIDE_PLACEHOLDER: HarnessGuidePageView = {
    title: "",
    summary: "",
    tool: "claude",
    sections: [1, 2].map((n) => ({ id: `s${n}`, title: "", markdown: "" })),
    outline: [1, 2, 3].map((n) => ({ id: `o${n}`, label: "", href: `#o${n}` })),
    doctor: HARNESS_DOCTOR_PLACEHOLDER,
    fixing: [],
}

/** What the route hands the guide page: the tool and the guide in the address. */
type GuideRoute = { readonly tool: string; readonly slug: string }

const guideLabelsOf = (t: ReturnType<typeof useTranslations<"app.harness.guide">>): HarnessGuideLabels => ({
    navTitle: t("navTitle"),
    navEmpty: t("navEmpty"),
    outlineTitle: t("outlineTitle"),
    outlineEmpty: t("outlineEmpty"),
    toolDescription: t("toolDescription"),
    doctorTitle: t("doctorTitle"),
    doctorCommandLabel: t("doctorCommandLabel"),
    doctorCommandDescription: t("doctorCommandDescription"),
    doctorEmpty: t("doctorEmpty"),
    toolTitle: t("toolTitle"),
    backLabel: t("backToUse"),
})

/** The guide on screen: its sections and outline, the doctor panel, and the failing conditions it fixes, led down to its fix section. */
const guidePageOf = (
    each: HarnessGuideView | undefined,
    route: GuideRoute,
    tool: HarnessTool,
    words: HarnessUseWords,
): HarnessGuidePageView => {
    const probes = each?.probes ?? []
    const ranAt = probes.reduce((newest, probe) => (probe.at.localeCompare(newest) > 0 ? probe.at : newest), "")
    const doctor = doctorPanelOf({ tool, command: doctorCommandOf(tool), ranAt, probes }, words)
    // A condition this guide fixes leads down to the section that shows the fix, never to the page that is open.
    const fixedHere = new Set(probes.filter((probe) => probe.guideSlug === route.slug).map((probe) => probe.id))
    const fixSection = each?.fixSection ?? ""
    return {
        title: each?.title ?? "",
        summary: (each?.summary ?? "").replaceAll("`", ""),
        tool: each?.tool ?? tool,
        sections: each?.sections ?? [],
        outline: outlineOf(each?.sections ?? []),
        doctor,
        fixing: doctor.probes
            .filter((probe) => probe.isFailing && fixedHere.has(probe.id))
            .map((probe) => ({ ...probe, fixHref: fixSection === "" ? "" : `#${fixSection}` })),
    }
}

/**
 * The connected guide page: reads the guide and cuts its markdown into anchored sections with an outline, reads the newest
 * `harness doctor` result of the guide's tool for the panel, and moves to the same guide of the other tool when the learner
 * switches the tool (and remembers the pick).
 */
export const useHarnessGuideScreen = (route: GuideRoute): HarnessGuideScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.guide")
    const format = useFormatter()
    const router = navigation.useRouter()
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const tool = toolOf(route.tool)
    const other = otherToolOf(tool)
    const guide = useQueryHarnessGuideSwr(tool, route.slug, locale)
    const own = useQueryHarnessGuidesSwr(tool, locale)
    const twins = useQueryHarnessGuidesSwr(other, locale)
    const { choose } = useHarnessTool()
    useDocumentTitle(guide.data?.title)
    const words: HarnessUseWords = {
        common,
        probesSummary: (passed, total) => t("probesSummary", { passed, total }),
        passedCount: (count) => t("passedCount", { count }),
        notRunCount: (count) => t("notRunCount", { count }),
        conditionCount: (count) => t("conditionCount", { count }),
        fix: t("fix"),
        failing: (title) => t("failing", { title }),
        never: t("never"),
        when: (iso) => t("ranAt", { when: format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) }),
    }
    const view = mapSlot(slotOfSwr(guide), (each) => guidePageOf(each, route, tool, words))
    const labelsForSlot = slotLabels(t("missing"), { title: t("errorTitle"), text: t("errorText") })
    const pageNotice = pageFailureOf(view, labelsForSlot, () => void guide.mutate(), { label: t("backToUse"), href: HARNESS_ROUTES.use })
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "use",
                title: (guide.data?.title ?? t("title")).replaceAll("`", ""),
                ...(guide.data === undefined ? {} : { description: guide.data.summary.replaceAll("`", "") }),
                trail: [[common.tabs.use, HARNESS_ROUTES.use]],
            }),
            guide: view,
            guidePlaceholder: HARNESS_GUIDE_PLACEHOLDER,
            guides:
                own.data === undefined
                    ? []
                    : own.data.map((each) => ({
                          id: each.slug,
                          title: each.title.replaceAll("`", ""),
                          href: harnessGuidePath(tool, each.slug),
                          isCurrent: each.slug === route.slug,
                      })),
            slotLabels: labelsForSlot,
            pageNotice,
            labels: guideLabelsOf(t),
            common,
            toolOptions: HARNESS_TOOLS.map((each) => ({ id: each, label: common.tools[each] })),
            backHref: HARNESS_ROUTES.use,
        },
        on: {
            retryGuide: () => void guide.mutate(),
            chooseTool: (value) => {
                const next = toolOf(value)
                choose(next)
                if (next === tool) return
                const index = own.data === undefined ? -1 : own.data.findIndex((each) => each.slug === route.slug)
                const twin = twins.data === undefined ? undefined : twins.data[index]
                router.push(twin === undefined ? HARNESS_ROUTES.use : harnessGuidePath(next, twin.slug))
            },
        },
    }
}
