"use client"

import type { PageHeaderContent } from "@starci/grammar/common"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { harnessHeaderOf, useHarnessCommonLabels, useHarnessTool, type HarnessCommonLabels } from "@/hooks/harness"
import { mapSlot, settledListSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessDoctorSwr, useQueryHarnessGuidesSwr, useQueryHarnessTrialsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_TOOLS, type DataSlot, type HarnessTool, type SlotLabels } from "@/modules/types"
import {
    HARNESS_DOCTOR_PLACEHOLDER,
    doctorPanelOf,
    guideItemOf,
    toolOf,
    trialItemOf,
    type HarnessDoctorPanelView,
    type HarnessGuideItemView,
    type HarnessTrialItemView,
    type HarnessUseWords,
} from "./harnessUse.shared"

/** The words of part 2. */
export type HarnessUseLabels = {
    readonly guidesTitle: string
    readonly guidesEmpty: string
    readonly doctorTitle: string
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
    readonly doctorEmpty: string
    readonly doctorOthersTitle: string
    readonly trialsTitle: string
    readonly trialsEmpty: string
    readonly trapColumn: string
    readonly shortcutsColumn: string
    readonly verdictColumn: string
    readonly costColumn: string
    readonly trialCommand: string
    readonly toolDescription: string
}

type HarnessUseScreenPropsToolOptionsItem = { readonly id: string; readonly label: string }

type HarnessUseScreenOn = {
        readonly retryGuides: () => void
        readonly retryDoctor: () => void
        readonly retryTrials: () => void
        readonly chooseTool: (value: string) => void
    }

type HarnessUseScreenProps = {
        readonly header: PageHeaderContent
        readonly guides: DataSlot<ReadonlyArray<HarnessGuideItemView>>
        readonly guidesPlaceholder: ReadonlyArray<HarnessGuideItemView>
        readonly doctor: DataSlot<HarnessDoctorPanelView>
        readonly doctorPlaceholder: HarnessDoctorPanelView
        readonly trials: DataSlot<ReadonlyArray<HarnessTrialItemView>>
        readonly trialsPlaceholder: ReadonlyArray<HarnessTrialItemView>
        readonly slotLabels: SlotLabels
        readonly labels: HarnessUseLabels
        readonly common: HarnessCommonLabels
        readonly tool: HarnessTool
        readonly toolOptions: ReadonlyArray<HarnessUseScreenPropsToolOptionsItem>
    }

/** Part 2 of the harness area: three reads that wait and fail on their own. */
export type HarnessUseScreen = {
    readonly props: HarnessUseScreenProps
    readonly on: HarnessUseScreenOn
}

/** The same-shape guide list the skeleton draws while the first read runs. */
const HARNESS_GUIDES_PLACEHOLDER: ReadonlyArray<HarnessGuideItemView> = [1, 2, 3].map((n) => ({
    slug: `g${n}`,
    title: "",
    summary: "",
    href: "/",
}))

/** The same-shape trial table the skeleton draws while the first read runs. */
const HARNESS_TRIALS_PLACEHOLDER: ReadonlyArray<HarnessTrialItemView> = [1, 2].map((n) => ({
    id: `t${n}`,
    title: "",
    summary: "",
    shortcuts: "",
    verdict: "",
    state: undefined,
    cost: "~ x",
    command: "",
}))

/**
 * The connected part 2: the guides, the newest `harness doctor` result and the trials of the tool the learner picked, three reads
 * that the CLI's relayed results refresh every few seconds without a reload.
 */
export const useHarnessUseScreen = (): HarnessUseScreen => {
    const locale = useLocale()
    const t = useTranslations("app.harness.use")
    const format = useFormatter()
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const { tool, choose } = useHarnessTool()
    const guides = useQueryHarnessGuidesSwr(tool, locale)
    const doctor = useQueryHarnessDoctorSwr(tool, locale)
    const trials = useQueryHarnessTrialsSwr(tool, locale)
    useDocumentTitle(t("title"))
    const words: HarnessUseWords = {
        common,
        probesSummary: (passed, total) => t("probesSummary", { passed, total }),
        othersSummary: (passed, skipped) => t("othersSummary", { passed, skipped }),
        fix: t("fix"),
        noShortcuts: t("noShortcuts"),
        never: t("never"),
        notSeen: t("notSeen"),
        shortcut: (label, isBlocked) => (isBlocked ? t("shortcutBlocked", { label }) : label),
        budget: (usd) => t("budget", { usd: format.number(usd, { style: "currency", currency: "USD" }) }),
        when: (iso) => t("ranAt", { when: format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" }) }),
    }
    const guidesSlot = slotOfSwr(guides)
    // One failure notice per page: when the guides failed, the other two reads are not drawn.
    const hideRest = "isError" in guidesSlot
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "use",
                title: t("title"),
                description: t("description"),
                trail: [],
            }),
            guides: mapSlot(guidesSlot, (rows) => rows.map((each) => guideItemOf(each))),
            guidesPlaceholder: HARNESS_GUIDES_PLACEHOLDER,
            doctor: hideRest ? { isForbidden: true } : mapSlot(slotOfSwr(doctor), (each) => doctorPanelOf(each, words)),
            doctorPlaceholder: HARNESS_DOCTOR_PLACEHOLDER,
            trials: hideRest
                ? { isForbidden: true }
                : settledListSlot(mapSlot(slotOfSwr(trials), (rows) => rows.map((each) => trialItemOf(each, words)))),
            trialsPlaceholder: HARNESS_TRIALS_PLACEHOLDER,
            slotLabels: slotLabels(t("empty"), { title: t("errorTitle"), text: t("errorText") }),
            labels: {
                guidesTitle: t("guidesTitle"),
                guidesEmpty: t("guidesEmpty"),
                doctorTitle: t("doctorTitle"),
                doctorCommandLabel: t("doctorCommandLabel"),
                doctorCommandDescription: t("doctorCommandDescription"),
                doctorEmpty: t("doctorEmpty"),
                doctorOthersTitle: t("doctorOthersTitle"),
                trialsTitle: t("trialsTitle"),
                trialsEmpty: t("trialsEmpty"),
                trapColumn: t("trapColumn"),
                shortcutsColumn: t("shortcutsColumn"),
                verdictColumn: t("verdictColumn"),
                costColumn: t("costColumn"),
                trialCommand: t("trialCommand"),
                toolDescription: t("toolDescription"),
            },
            common,
            tool,
            toolOptions: HARNESS_TOOLS.map((each) => ({ id: each, label: common.tools[each] })),
        },
        on: {
            retryGuides: () => void guides.mutate(),
            retryDoctor: () => void doctor.mutate(),
            retryTrials: () => void trials.mutate(),
            chooseTool: (value) => choose(toolOf(value)),
        },
    }
}
