import type { useFormatter, useTranslations } from "next-intl"
import { conceptCardOf } from "@/hooks/projectMilestone"
import type { ProjectMilestoneRead, ProjectRead } from "@/hooks/swr"
import type { ConceptEvidenceExtras } from "./useConceptEvidenceExtras"
import type { CiRunView, ConceptProbeLine, ProjectConceptView } from "@/modules/types"

type Translate = ReturnType<typeof useTranslations>
type Formatter = ReturnType<typeof useFormatter>

/** The probe log of one concept: the results of the latest probe run that name it, as passed or failed lines in words. */
const probeLinesOf = (
    t: Translate,
    project: ProjectRead | undefined,
    conceptId: string,
): ReadonlyArray<ConceptProbeLine> =>
    (project?.lastProbeRun?.results ?? [])
        .filter((result) => result.conceptId === conceptId)
        .map((result) => {
            const reason = t(`reason.${result.reason}`, {
                ...Object.fromEntries(result.facts.map((fact) => [fact.key, fact.value])),
                placeholder: "{{message}}",
            })
            return { id: result.probeId, passed: result.passed, text: reason }
        })

/** The latest signed CI run of the project in words, or undefined when none ran. */
const ciOf = (t: Translate, format: Formatter, project: ProjectRead | undefined): CiRunView | undefined => {
    const run = project?.lastCiRun
    if (run === undefined || run === null) return undefined
    return {
        run: run.runId,
        commit: run.commit,
        verdictLabel: t(run.passed ? "detail.ciPassed" : "detail.ciFailed"),
        verdictState: run.passed ? "done" : "error",
        when: format.relativeTime(new Date(run.at)),
    }
}

/** What each folded row answers while closed: the count of the probes, the CI verdict, the code-read score and the CV line. */
const summariesOf = (
    t: Translate,
    probeLines: ReadonlyArray<ConceptProbeLine>,
    ci: CiRunView | undefined,
    extras: ConceptEvidenceExtras,
): ProjectConceptView["summaries"] => {
    const passed = probeLines.filter((line) => line.passed).length
    const met = extras.rubric.filter((row) => row.verdict === "met").length
    const cv = extras.cv
    const proved = cv?.isProved === true ? "concept.cvVerified" : "concept.cvPreview"
    return {
        probe:
            probeLines.length === 0
                ? t("concept.probeNotRun")
                : t("concept.probeSummary", { passed, failed: probeLines.length - passed }),
        ci: ci === undefined ? t("concept.ciNone") : `${ci.verdictLabel} · ${ci.when}`,
        rubric:
            extras.rubric.length === 0
                ? t("concept.rubricNotRead")
                : t("concept.rubricSummary", { met, total: extras.rubric.length }),
        cv: cv === undefined ? t("concept.cvNone") : t(proved),
    }
}

/**
 * The evidence page of one concept, from the milestone read that holds it, the project read that holds the last runs, and the extras
 * of the evidence door (the code-read rubric and the CV line). Undefined when the milestone does not list the concept.
 */
export const projectConceptViewOf = (
    t: Translate,
    format: Formatter,
    milestone: ProjectMilestoneRead,
    project: ProjectRead | undefined,
    conceptId: string,
    extras: ConceptEvidenceExtras,
): ProjectConceptView | undefined => {
    const concept = milestone.concepts.find((each) => each.id === conceptId)
    if (concept === undefined) return undefined
    const probeLines = probeLinesOf(t, project, conceptId)
    const ci = ciOf(t, format, project)
    return {
        concept: conceptCardOf(t, concept),
        projectName: milestone.project.name,
        milestoneTitle: milestone.milestone.title,
        deployedUrl: milestone.project.deployedUrl ?? "",
        endpoint: concept.slots.some((slot) => slot.slot === "probe") ? (concept.endpoint ?? "") : "",
        probeLines,
        ci,
        rubric: extras.rubric,
        cv: extras.cv,
        cvTitle: t(extras.cv?.isProved === true ? "concept.cvTitleVerified" : "concept.cvTitle"),
        summaries: summariesOf(t, probeLines, ci, extras),
    }
}
