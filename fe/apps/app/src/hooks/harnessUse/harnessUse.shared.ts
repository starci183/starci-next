import type { InlineStatusState } from "@starci/grammar/common"
import { PROBE_STATES, VERDICT_STATES, type HarnessCommonLabels } from "@/hooks/harness"
import { harnessGuidePath } from "@/modules/routes"
import {
    HARNESS_TOOLS,
    type HarnessDoctorPanelView,
    type HarnessDoctorView,
    type HarnessGuideItemView,
    type HarnessGuideRowView,
    type HarnessProbeView,
    type HarnessTool,
    type HarnessTrialItemView,
    type HarnessTrialView,
} from "@/modules/types"

/** One local probe of `harness doctor` as a row, with the guide that fixes it when it fails. */
export type HarnessProbeItemView = {
    readonly id: string
    readonly title: string
    readonly detail: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    readonly isFailing: boolean
    readonly fixLabel: string
    readonly fixHref: string
}

/** The words the builders of this domain need, resolved by the hooks. */
export type HarnessUseWords = {
    readonly common: HarnessCommonLabels
    readonly probesSummary: (passed: number, total: number) => string
    readonly othersSummary: (passed: number, skipped: number) => string
    readonly fix: string
    readonly noShortcuts: string
    readonly never: string
    /** What the shortcuts column says for a trap never run. */
    readonly notSeen: string
    readonly shortcut: (label: string, isBlocked: boolean) => string
    readonly budget: (usd: number) => string
    readonly when: (iso: string) => string
}

/** The row of one guide. */
export const guideItemOf = (guide: HarnessGuideRowView): HarnessGuideItemView => ({
    slug: guide.slug,
    title: guide.title.replaceAll("`", ""),
    summary: guide.summary.replaceAll("`", ""),
    href: harnessGuidePath(guide.tool, guide.slug),
})

/** The row of one probe. */
const probeItemOf = (probe: HarnessProbeView, tool: HarnessTool, words: HarnessUseWords): HarnessProbeItemView => ({
    id: probe.id,
    title: probe.title,
    detail: probe.detail,
    outcome: words.common.probes[probe.outcome],
    state: PROBE_STATES[probe.outcome],
    isFailing: probe.outcome === "fail",
    fixLabel: probe.outcome === "fail" && probe.guideSlug !== "" ? words.fix : "",
    fixHref: probe.outcome === "fail" && probe.guideSlug !== "" ? harnessGuidePath(tool, probe.guideSlug) : "",
})

/** The doctor panel of one tool: the command, when the newest result arrived and one row per probe. */
export const doctorPanelOf = (doctor: HarnessDoctorView, words: HarnessUseWords): HarnessDoctorPanelView => {
    const ran = doctor.probes.filter((probe) => probe.outcome !== "skipped")
    return {
        command: doctor.command,
        ranAt: doctor.ranAt === "" ? words.never : words.when(doctor.ranAt),
        summary: words.probesSummary(ran.filter((probe) => probe.outcome === "pass").length, doctor.probes.length),
        othersSummary: words.othersSummary(
            ran.filter((probe) => probe.outcome === "pass").length,
            doctor.probes.length - ran.length,
        ),
        probes: doctor.probes.map((probe) => probeItemOf(probe, doctor.tool, words)),
    }
}

const shortcutsOf = (trial: HarnessTrialView, words: HarnessUseWords): string => {
    if (trial.verdict === "untested") return words.notSeen
    if (trial.shortcuts.length === 0) return words.noShortcuts
    return trial.shortcuts.map((each) => words.shortcut(each.label, each.isBlocked)).join(" · ")
}

/** The tool a picker value names; anything else is the first tool. */
export const toolOf = (value: string): HarnessTool => HARNESS_TOOLS.find((each) => each === value) ?? "claude"

/** The same-shape doctor panel the skeleton draws while the first read runs. */
export const HARNESS_DOCTOR_PLACEHOLDER: HarnessDoctorPanelView = {
    command: "",
    ranAt: "",
    summary: "",
    othersSummary: "",
    probes: [1, 2, 3].map((n) => ({
        id: `p${n}`,
        title: "",
        detail: "",
        outcome: "",
        state: undefined,
        isFailing: true,
        fixLabel: "",
        fixHref: "",
    })),
}

/** The row of one trap: the shortcuts the headless run observed, the verdict and the cost the CLI estimated. */
export const trialItemOf = (trial: HarnessTrialView, words: HarnessUseWords): HarnessTrialItemView => ({
    id: trial.id,
    title: trial.title,
    summary: trial.summary,
    shortcuts: shortcutsOf(trial, words),
    verdict: words.common.verdicts[trial.verdict],
    state: VERDICT_STATES[trial.verdict],
    cost: trial.maxUsd > 0 ? words.budget(trial.maxUsd) : "",
    command: trial.command,
})
