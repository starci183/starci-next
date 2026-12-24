"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { otherToolOf, toolOf, toolOptionsOf, harnessHeaderOf, useHarnessCommonLabels, useHarnessTool } from "@/hooks/harness"
import { loadingSlot, mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessDoctorSwr, useQueryHarnessGuidesSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES } from "@/modules/routes"
import type { HarnessGuideItemView, HarnessUseBaseProps } from "@/modules/types"
import {
    HARNESS_MACHINE_PLACEHOLDER,
    guideItemsOf,
    machineOf,
    type HarnessMachineWords,
} from "./harnessUse.shared"

/** The same-shape guide list the skeleton draws while the first read runs. */
const HARNESS_GUIDES_PLACEHOLDER: ReadonlyArray<HarnessGuideItemView> = [1, 2, 3].map((n) => ({
    slug: `g${n}`,
    title: "",
    summary: "",
    href: "/",
}))

/** The words of the machine check, resolved from the catalog of the Use page. */
const useMachineWords = (): HarnessMachineWords => {
    const t = useTranslations("app.harness.use")
    const format = useFormatter()
    return {
        common: useHarnessCommonLabels(),
        passedCount: (count) => t("passedCount", { count }),
        notRunCount: (count) => t("notRunCount", { count }),
        conditionCount: (count) => t("conditionCount", { count }),
        fix: t("fix"),
        when: (iso) =>
            t("ranAt", { when: format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) }),
        failing: (title) => t("failing", { title }),
        neverTitle: t("neverTitle"),
        allPassed: (total) => t("allPassed", { total }),
        somePassed: (passed, total) => t("somePassed", { passed, total }),
        runLabel: t("runLabel"),
        runAgainLabel: t("runAgainLabel"),
        runDescription: t("runDescription"),
    }
}

/**
 * The connected part 2: the newest `harness doctor` result and the guides of the tool the learner picked, two reads that the CLI's
 * relayed results refresh every few seconds without a reload.
 */
export const useHarnessUseScreen = (): HarnessUseBaseProps => {
    const locale = useLocale()
    const t = useTranslations("app.harness.use")
    const common = useHarnessCommonLabels()
    const words = useMachineWords()
    const slotLabels = useSlotLabels()
    const { tool, choose } = useHarnessTool()
    const guides = useQueryHarnessGuidesSwr(tool, locale)
    const doctor = useQueryHarnessDoctorSwr(tool, locale)
    useDocumentTitle(t("title"))
    const guidesSlot = slotOfSwr(guides)
    const machineSlot = mapSlot(slotOfSwr(doctor), (each) => machineOf(each, words))
    const otherTool = otherToolOf(tool)
    const hasNoGuide = "isEmpty" in guidesSlot
    const hasNoCondition = "items" in machineSlot && machineSlot.items.verdict === undefined
    // No guide yet, and the check has not answered: wait, so the page never says "no guides" and then "nothing" one after the other.
    const isWaiting = hasNoGuide && "isLoading" in machineSlot
    return {
        props: {
            header: harnessHeaderOf(common, { active: "use", title: t("title"), trail: [] }),
            guides: isWaiting
                ? loadingSlot()
                : settledListSlot(
                      mapSlot(guidesSlot, (rows) =>
                          guideItemsOf(rows, doctor.data, (summary) => t("fixesFault", { summary })),
                      ),
                  ),
            guidesPlaceholder: HARNESS_GUIDES_PLACEHOLDER,
            // One failure notice per page: when the guides failed, the check is not drawn.
            machine: "isError" in guidesSlot ? { isForbidden: true } : machineSlot,
            machinePlaceholder: HARNESS_MACHINE_PLACEHOLDER,
            nothing:
                hasNoGuide && hasNoCondition
                    ? {
                          message: t("nothingTitle", { tool: common.tools[tool] }),
                          description: t("nothingText"),
                          actionLabel: t("seeOther", { tool: common.tools[otherTool] }),
                          otherTool,
                      }
                    : undefined,
            trialsHref: HARNESS_ROUTES.trials,
            slotLabels: slotLabels(t("guidesEmpty"), { title: t("errorTitle"), text: t("errorText") }),
            labels: {
                guidesTitle: t("guidesTitle"),
                guidesEmpty: t("guidesEmpty"),
                doctorEmpty: t("doctorEmpty"),
                alsoFailingTitle: t("alsoFailingTitle"),
                doctorOthersTitle: t("doctorOthersTitle"),
                conditionsTitle: t("conditionsTitle"),
                trialsLink: t("trialsLink"),
            },
            common,
            tool,
            toolOptions: toolOptionsOf(common),
        },
        on: {
            retryGuides: () => void guides.mutate(),
            retryMachine: () => void doctor.mutate(),
            chooseTool: (value) => choose(toolOf(value)),
        },
    }
}
