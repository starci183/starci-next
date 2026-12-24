import { PROBE_STATES, type HarnessCommonLabels } from "@/hooks/harness"
import { harnessGuidePath } from "@/modules/routes"
import type {
    HarnessDoctorPanelView,
    HarnessDoctorView,
    HarnessGuideItemView,
    HarnessGuidePageView,
    HarnessGuideRowView,
    HarnessMachineView,
    HarnessProbeItemView,
    HarnessProbeView,
    HarnessTool,
    HarnessVerdictView,
} from "@/modules/types"

/** The words the doctor builders need, resolved by the hooks. */
export type HarnessUseWords = {
    readonly common: HarnessCommonLabels
    readonly probesSummary: (passed: number, total: number) => string
    readonly passedCount: (count: number) => string
    readonly notRunCount: (count: number) => string
    readonly conditionCount: (count: number) => string
    readonly fix: string
    /** The headline of a failing condition: says the condition is not met, so its name never reads as a fact. */
    readonly failing: (title: string) => string
    readonly never: string
    readonly when: (iso: string) => string
}

/** The words of the machine check on the Use page. */
export type HarnessMachineWords = Omit<HarnessUseWords, "never" | "probesSummary"> & {
    readonly neverTitle: string
    readonly allPassed: (total: number) => string
    readonly somePassed: (passed: number, total: number) => string
    readonly runLabel: string
    readonly runAgainLabel: string
    readonly runDescription: string
}

/** The row of one guide. */
const guideItemOf = (guide: HarnessGuideRowView): HarnessGuideItemView => ({
    slug: guide.slug,
    title: guide.title.replaceAll("`", ""),
    summary: guide.summary.replaceAll("`", ""),
    href: harnessGuidePath(guide.tool, guide.slug),
})

/** The guides of the tool, those that fix a failing condition first and saying so; the rest keep the server's order. */
export const guideItemsOf = (
    guides: ReadonlyArray<HarnessGuideRowView>,
    doctor: HarnessDoctorView | undefined,
    fixesFault: (summary: string) => string,
): ReadonlyArray<HarnessGuideItemView> => {
    const fixing = new Set(
        (doctor?.probes ?? []).filter((probe) => probe.outcome === "fail").map((probe) => probe.guideSlug),
    )
    const first = guides.filter((guide) => fixing.has(guide.slug)).map((guide) => guideItemOf(guide))
    return [
        ...first.map((guide) => ({ ...guide, summary: fixesFault(guide.summary) })),
        ...guides.filter((guide) => !fixing.has(guide.slug)).map((guide) => guideItemOf(guide)),
    ]
}

/** The row of one probe. */
const probeItemOf = (
    probe: HarnessProbeView,
    tool: HarnessTool,
    words: Pick<HarnessUseWords, "common" | "fix" | "failing">,
): HarnessProbeItemView => ({
    id: probe.id,
    title: probe.title,
    headline: probe.outcome === "fail" ? words.failing(probe.title) : probe.title,
    detail: probe.detail,
    outcome: words.common.probes[probe.outcome],
    state: PROBE_STATES[probe.outcome],
    isFailing: probe.outcome === "fail",
    fixLabel: probe.outcome === "fail" && probe.guideSlug !== "" ? words.fix : "",
    fixHref: probe.outcome === "fail" && probe.guideSlug !== "" ? harnessGuidePath(tool, probe.guideSlug) : "",
})

/** How the folded conditions stand, never with a zero: one number when they all stand alike, else each state that has some. */
const othersSummaryOf = (
    passed: number,
    notRun: number,
    isAlike: boolean,
    words: Pick<HarnessUseWords, "passedCount" | "notRunCount" | "conditionCount">,
): string => {
    if (isAlike) return words.conditionCount(passed + notRun)
    const parts = [passed > 0 ? words.passedCount(passed) : "", notRun > 0 ? words.notRunCount(notRun) : ""]
    return parts.filter((part) => part !== "").join(", ")
}

/** The doctor panel of one tool: the command, when the newest result arrived and one row per probe. */
export const doctorPanelOf = (doctor: HarnessDoctorView, words: HarnessUseWords): HarnessDoctorPanelView => {
    const countOf = (outcome: HarnessProbeView["outcome"]): number =>
        doctor.probes.filter((probe) => probe.outcome === outcome).length
    const passed = countOf("pass")
    const notRun = countOf("skipped")
    const isEveryCondition = countOf("fail") === 0 && (passed === 0 || notRun === 0)
    return {
        command: doctor.command,
        ranAt: doctor.ranAt === "" ? words.never : words.when(doctor.ranAt),
        summary: words.probesSummary(passed, doctor.probes.length),
        isEveryCondition,
        othersSummary: othersSummaryOf(passed, notRun, isEveryCondition, words),
        probes: doctor.probes.map((probe) => probeItemOf(probe, doctor.tool, words)),
    }
}

/** The first thing the check says when nothing fails: never run, every condition passed, or some of them not run. */
const calmVerdictOf = (passed: number, ran: number, total: number, words: HarnessMachineWords): HarnessVerdictView => {
    const quiet = { description: "", fixLabel: "", fixHref: "" }
    if (ran === 0) return { ...quiet, tone: "informative", title: words.neverTitle }
    return passed === total
        ? { ...quiet, tone: "affirmative", title: words.allPassed(total) }
        : { ...quiet, tone: "informative", title: words.somePassed(passed, total) }
}

/**
 * The check of the learner's machine: the condition to fix first (one with a guide before one without), else how the machine stands;
 * then the command, the other failing conditions and the rest.
 */
export const machineOf = (doctor: HarnessDoctorView, words: HarnessMachineWords): HarnessMachineView => {
    const probes = doctor.probes.map((probe) => probeItemOf(probe, doctor.tool, words))
    const failing = probes.filter((probe) => probe.isFailing)
    const others = probes.filter((probe) => !probe.isFailing)
    const ran = doctor.probes.filter((probe) => probe.outcome !== "skipped").length
    const passed = ran - failing.length
    const notRun = probes.length - ran
    const isAlike = failing.length === 0 && (passed === 0 || notRun === 0)
    const lead = failing.find((probe) => probe.fixHref !== "") ?? failing[0]
    const calm = probes.length === 0 ? undefined : calmVerdictOf(passed, ran, probes.length, words)
    return {
        verdict:
            lead === undefined
                ? calm
                : {
                      tone: "negative",
                      title: lead.headline,
                      description: lead.detail,
                      fixLabel: lead.fixLabel,
                      fixHref: lead.fixHref,
                  },
        command: doctor.command,
        commandLabel: ran === 0 ? words.runLabel : words.runAgainLabel,
        commandDescription:
            doctor.ranAt === "" ? words.runDescription : `${words.when(doctor.ranAt)}. ${words.runDescription}`,
        alsoFailing: failing.filter((probe) => probe !== lead),
        others,
        isEveryCondition: isAlike,
        othersSummary: othersSummaryOf(passed, notRun, isAlike, words),
    }
}

/** The same-shape doctor panel the skeleton draws while the first read runs. */
export const HARNESS_DOCTOR_PLACEHOLDER: HarnessDoctorPanelView = {
    command: "",
    ranAt: "",
    summary: "",
    isEveryCondition: false,
    othersSummary: "",
    probes: [1, 2, 3].map((n) => ({
        id: `p${n}`,
        title: "",
        headline: "",
        detail: "",
        outcome: "",
        state: undefined,
        isFailing: true,
        fixLabel: "",
        fixHref: "",
    })),
}

/** Words of a width and no letters, so a skeleton keeps the box of the ready text. */
const blank = (width: number): string => " ".repeat(width)

/** The same-shape machine check the skeleton draws while the first read runs: one condition to fix. */
export const HARNESS_MACHINE_PLACEHOLDER: HarnessMachineView = {
    verdict: { tone: "negative", title: blank(34), description: blank(42), fixLabel: blank(12), fixHref: "/" },
    command: blank(40),
    commandLabel: blank(18),
    commandDescription: blank(110),
    alsoFailing: [],
    others: HARNESS_DOCTOR_PLACEHOLDER.probes,
    isEveryCondition: false,
    othersSummary: blank(20),
}

/** The same-shape guide the skeleton draws while the first read runs. */
export const HARNESS_GUIDE_PLACEHOLDER: HarnessGuidePageView = {
    title: "",
    summary: "",
    tool: "claude",
    sections: [1, 2].map((n) => ({ id: `s${n}`, title: "", markdown: "" })),
    outline: [1, 2, 3].map((n) => ({ id: `o${n}`, label: "", href: `#o${n}` })),
    doctor: HARNESS_DOCTOR_PLACEHOLDER,
    fixing: [],
}
