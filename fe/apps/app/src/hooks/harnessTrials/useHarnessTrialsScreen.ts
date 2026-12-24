"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { harnessHeaderOf, otherToolOf, toolOf, toolOptionsOf, useHarnessCommonLabels, useHarnessTool } from "@/hooks/harness"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryHarnessTrialsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { HARNESS_ROUTES } from "@/modules/routes"
import type { HarnessTrialsBaseProps } from "@/modules/types"
import { HARNESS_TRIALS_PLACEHOLDER, trialItemOf, type HarnessTrialWords } from "./harnessTrials.shared"

/**
 * The connected trials page: the traps of the tool the learner picked and how the newest run of each ended. The CLI's relayed results
 * refresh it every few seconds without a reload.
 */
export const useHarnessTrialsScreen = (): HarnessTrialsBaseProps => {
    const locale = useLocale()
    const t = useTranslations("app.harness.trials")
    const format = useFormatter()
    const common = useHarnessCommonLabels()
    const slotLabels = useSlotLabels()
    const { tool, choose } = useHarnessTool()
    const trials = useQueryHarnessTrialsSwr(tool, locale)
    useDocumentTitle(t("title"))
    const words: HarnessTrialWords = {
        common,
        noShortcuts: t("noShortcuts"),
        notSeen: t("notSeen"),
        shortcut: (label, isBlocked) => (isBlocked ? t("shortcutBlocked", { label }) : label),
        budget: (usd) => t("budget", { usd: format.number(usd, { style: "currency", currency: "USD" }) }),
    }
    const otherTool = otherToolOf(tool)
    return {
        props: {
            header: harnessHeaderOf(common, {
                active: "use",
                title: t("title"),
                trail: [[common.tabs.use, HARNESS_ROUTES.use]],
            }),
            trials: mapSlot(slotOfSwr(trials), (rows) => rows.map((each) => trialItemOf(each, words))),
            trialsPlaceholder: HARNESS_TRIALS_PLACEHOLDER,
            slotLabels: slotLabels(t("empty"), { title: t("errorTitle"), text: t("errorText") }),
            labels: {
                toolLabel: common.toolLabel,
                listTitle: t("listTitle"),
                trapColumn: t("trapColumn"),
                shortcutsColumn: t("shortcutsColumn"),
                verdictColumn: t("verdictColumn"),
                costColumn: t("costColumn"),
                trialNote: t("trialNote"),
                commandLabel: (title) => t("commandLabel", { title }),
                trapName: (name) => t("trapName", { name }),
                copy: common.copy.copy,
                copied: common.copy.copied,
                copyError: common.copy.copyError,
                seeOther: t("seeOther", { tool: common.tools[otherTool] }),
            },
            tool,
            otherTool,
            toolOptions: toolOptionsOf(common),
        },
        on: {
            retry: () => void trials.mutate(),
            chooseTool: (value) => choose(toolOf(value)),
        },
    }
}
