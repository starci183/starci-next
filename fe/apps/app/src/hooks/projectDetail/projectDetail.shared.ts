import type { useFormatter, useTranslations } from "next-intl"
import type { ProjectRead, RelayDevices } from "@/hooks/swr"
import { projectMilestonePath } from "@/modules/routes"
import type { ChipView, ProjectDetailView, ProjectMachineView } from "@/modules/types"

type Translate = ReturnType<typeof useTranslations>

/** The chip of a milestone by its state; a locked one says so. */
const milestoneChipOf = (t: Translate, milestone: ProjectRead["milestones"][number]): ChipView => {
    if (milestone.locked) return { label: t("detail.locked"), state: undefined }
    const label = t(`detail.milestoneState.${milestone.state}`)
    if (milestone.state === "done") return { label, state: "done" }
    return { label, state: milestone.state === "in-progress" ? "inProgress" : undefined }
}

/** The state chip of the whole project: proved when every concept is, practising when any result exists, else not started. */
const stateOf = (t: Translate, project: ProjectRead): ChipView => {
    if (project.conceptCount > 0 && project.provedConceptCount === project.conceptCount) {
        return { label: t("milestone.conceptState.proved"), state: "done" }
    }
    if (project.provedConceptCount > 0 || project.practisingConceptCount > 0) {
        return { label: t("milestone.conceptState.practising"), state: "inProgress" }
    }
    return { label: t("detail.milestoneState.todo"), state: undefined }
}

/** The verdict chip of a run. */
const verdictOf = (t: Translate, passed: boolean): ChipView =>
    passed ? { label: t("detail.ciPassed"), state: "done" } : { label: t("detail.ciFailed"), state: "error" }

/** The words of a probe result: its name, the reason code in words and the facts the reason names. */
const probeWordsOf = (t: Translate, probe: ProjectRead["lastProbeRun"]): ProjectDetailView["probes"] =>
    (probe?.results ?? []).map((result) => {
        const reason = t(`reason.${result.reason}`, {
            ...Object.fromEntries(result.facts.map((fact) => [fact.key, fact.value])),
            placeholder: "{{message}}",
        })
        return {
            id: `${result.conceptId ?? "deployment"}:${result.probeId}`,
            chip: verdictOf(t, result.passed),
            text: reason,
        }
    })

/** The latest runs: the signed CI run and the server probe run, each only when it exists. */
const runsOf = (t: Translate, project: ProjectRead): ProjectDetailView["runs"] => {
    const { lastCiRun: ci, lastProbeRun: probe } = project
    return [
        ...(ci === null
            ? []
            : [
                  {
                      id: `ci-${ci.runId}`,
                      kind: t("detail.runCi"),
                      detail: t("detail.ciRun", { commit: ci.commit }),
                      verdict: verdictOf(t, ci.passed),
                      at: ci.at,
                  },
              ]),
        ...(probe === null
            ? []
            : [
                  {
                      id: `probe-${probe.runId}`,
                      kind: t("detail.runProbe"),
                      detail: probe.url,
                      verdict: verdictOf(t, probe.passed),
                      at: probe.at,
                  },
              ]),
    ]
}

/** What is failing now: a red signed run and every failed probe of the last server run, with what that costs. */
const brokenOf = (t: Translate, project: ProjectRead): ProjectDetailView["broken"] => {
    const ci = project.lastCiRun
    const redRun = ci === null || ci.passed ? [] : [t("detail.brokenCi", { commit: ci.commit })]
    const probes = probeWordsOf(t, project.lastProbeRun).filter((probe) => probe.chip.state === "error")
    if (redRun.length === 0 && probes.length === 0) return undefined
    return {
        title: t("detail.brokenTitle"),
        // a probe line says it is the server's probe, the one the notice's button runs again
        description: [
            ...redRun,
            ...probes.map((probe) => t("detail.brokenProbe", { reason: probe.text })),
            t("detail.brokenCost"),
        ]
            .map((line) => line.replace(/\.$/, ""))
            .join(". ")
            .concat("."),
        canProbeAgain: probes.length > 0 && (project.deployedUrl ?? "") !== "",
    }
}

/** What each closed row of the page answers before it is opened. */
const summariesOf = (t: Translate, project: ProjectRead): ProjectDetailView["summaries"] => {
    const probes = probeWordsOf(t, project.lastProbeRun)
    const runs = runsOf(t, project)
    return {
        probes:
            probes.length === 0
                ? t("detail.probesNone")
                : t("detail.probesSummary", {
                      passed: probes.filter((probe) => probe.chip.state === "done").length,
                      count: probes.length,
                  }),
        runs:
            runs.length === 0
                ? t("detail.runsEmpty")
                : runs.map((run) => `${run.kind}: ${run.verdict?.label ?? ""}`).join(" · "),
        experience: t("detail.expSummary", {
            proved: project.provedConceptCount,
            practising: project.practisingConceptCount,
        }),
    }
}

/** The machine the page names: the connected one, else the one seen last; with none paired it says so. */
export const projectMachineOf = (
    t: Translate,
    format: ReturnType<typeof useFormatter>,
    devices: RelayDevices,
): ProjectMachineView => {
    const [named] = devices.toSorted(
        (left, right) =>
            Number(right.online) - Number(left.online) || (right.lastSeenAt ?? "").localeCompare(left.lastSeenAt ?? ""),
    )
    if (named === undefined) return { isPaired: false, isOnline: false, summary: t("detail.deviceNone") }
    return {
        isPaired: true,
        isOnline: named.online,
        summary:
            named.online || named.lastSeenAt === null
                ? named.name
                : t("detail.deviceSeen", {
                      name: named.name,
                      when: format.relativeTime(new Date(named.lastSeenAt), new Date()),
                  }),
    }
}

/** The project as it is drawn, from the read. */
export const projectDetailViewOf = (t: Translate, project: ProjectRead): ProjectDetailView => {
    const ci = project.lastCiRun
    const broken = brokenOf(t, project)
    const repo = project.repoUrl === null ? "" : project.repoUrl.replace(/^https?:\/\//, "")
    return {
        title: project.name,
        meta: [project.stack, project.language].filter((part) => part !== "").join(" · "),
        state: stateOf(t, project),
        repo: project.repoUrl ?? "",
        repoLabel: repo,
        milestones: project.milestones.map((milestone) => ({
            id: milestone.id,
            title: milestone.title,
            meta: t("detail.milestoneRow", { proved: milestone.provedCount, count: milestone.conceptCount }),
            percent:
                milestone.conceptCount === 0 ? 0 : Math.round((milestone.provedCount / milestone.conceptCount) * 100),
            chip: milestoneChipOf(t, milestone),
            href: projectMilestonePath(project.id, milestone.id),
        })),
        runs: runsOf(t, project),
        experience: [
            { id: "proved", title: t("detail.expProved"), count: project.provedConceptCount },
            { id: "practising", title: t("detail.expPractising"), count: project.practisingConceptCount },
            { id: "milestones", title: t("detail.expMilestones"), count: project.doneMilestoneCount },
        ],
        probes: probeWordsOf(t, project.lastProbeRun),
        ci:
            ci === null
                ? { label: t("detail.ciNotAttested"), state: undefined }
                : {
                      label: t(ci.passed ? "detail.ciAttested" : "detail.ciAttestedFailed"),
                      state: ci.passed ? "done" : "error",
                  },
        ciLine: ci === null ? t("detail.ciNone") : t("detail.ciRun", { commit: ci.commit }),
        deployedUrl: project.deployedUrl ?? "",
        ...(broken === undefined ? {} : { broken }),
        summaries: summariesOf(t, project),
    }
}
