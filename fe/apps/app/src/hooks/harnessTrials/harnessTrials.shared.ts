import { VERDICT_STATES, type HarnessCommonLabels } from "@/hooks/harness"
import type { HarnessTrialItemView, HarnessTrialView } from "@/modules/types"

/** The words the trap rows need, resolved by the hook. */
export type HarnessTrialWords = {
    readonly common: HarnessCommonLabels
    readonly noShortcuts: string
    /** What the shortcuts column says for a trap never run. */
    readonly notSeen: string
    readonly shortcut: (label: string, isBlocked: boolean) => string
    readonly budget: (usd: number) => string
}

const shortcutsOf = (trial: HarnessTrialView, words: HarnessTrialWords): string => {
    if (trial.verdict === "untested") return words.notSeen
    if (trial.shortcuts.length === 0) return words.noShortcuts
    return trial.shortcuts.map((each) => words.shortcut(each.label, each.isBlocked)).join(" · ")
}

/** The row of one trap: the shortcuts the headless run observed, the verdict and the cost the CLI estimated. */
export const trialItemOf = (trial: HarnessTrialView, words: HarnessTrialWords): HarnessTrialItemView => ({
    id: trial.id,
    title: trial.title,
    summary: trial.summary,
    shortcuts: shortcutsOf(trial, words),
    verdict: words.common.verdicts[trial.verdict],
    state: VERDICT_STATES[trial.verdict],
    cost: trial.maxUsd > 0 ? words.budget(trial.maxUsd) : "",
    command: trial.command,
})

/** The same-shape trap table the skeleton draws while the first read runs. */
export const HARNESS_TRIALS_PLACEHOLDER: ReadonlyArray<HarnessTrialItemView> = [1, 2].map((n) => ({
    id: `t${n}`,
    title: "",
    summary: "",
    shortcuts: "",
    verdict: "",
    state: undefined,
    cost: "~ x",
    command: "",
}))
