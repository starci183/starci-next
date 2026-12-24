"use client"

import { useTranslations } from "next-intl"
import { APP_ROUTES, projectMilestonePath, projectPath } from "@/modules/routes"
import type { ProjectConceptLabels } from "@/modules/types"

/** The fixed words of the concept evidence page, from the catalogue of the active language. */
export const useProjectConceptLabels = (projectId: string, milestoneId: string): ProjectConceptLabels => {
    const t = useTranslations("app.projects")
    const c = useTranslations("app.projects.concept")
    return {
        crumbTrail: t("milestone.crumbTrail"),
        crumbRoot: t("milestone.crumbRoot"),
        crumbRootHref: APP_ROUTES.projects,
        projectHref: projectPath(projectId),
        milestoneHref: projectMilestonePath(projectId, milestoneId),
        notFound: c("notFound"),
        notFoundText: c("notFoundText"),
        fallbackTitle: c("fallbackTitle"),
        back: c("back"),
        slotsTitle: c("slotsTitle"),
        detailsLabel: c("detailsLabel"),
        where: c("where"),
        change: c("change"),
        openLesson: c("openLesson"),
        explainOpen: c("explainOpen"),
        close: c("close"),
        cancel: c("cancel"),
        probeTitle: c("probeTitle"),
        probeEmpty: c("probeEmpty"),
        probeRun: c("probeRun"),
        probeRunning: c("probeRunning"),
        probeNoDeploy: c("probeNoDeploy"),
        ciTitle: c("ciTitle"),
        ciEmpty: c("ciEmpty"),
        ciRun: c("ciRun"),
        ciCommit: c("ciCommit"),
        ciVerdict: c("ciVerdict"),
        ciWhen: c("ciWhen"),
        rubricTitle: c("rubricTitle"),
        rubricEmpty: c("rubricEmpty"),
        verdict: { met: c("verdict.met"), partial: c("verdict.partial"), missing: c("verdict.missing") },
        cvTitle: c("cvTitle"),
        cvEmpty: c("cvEmpty"),
        cvVerified: c("cvVerified"),
        cvPreview: c("cvPreview"),
        cvNote: c("cvNote"),
        askClaude: c("askClaude"),
        askClaudeHref: APP_ROUTES.connect,
        lesson: c("lesson"),
        questionLabel: t("milestone.questionLabel"),
        pointerTitle: t("milestone.pointerTitle"),
        location: t("milestone.location"),
        locationHint: t("milestone.locationHint"),
        endpoint: t("milestone.endpoint"),
        endpointHint: t("milestone.endpointHint"),
        sampleBody: t("milestone.sampleBody"),
        sampleBodyHint: t("milestone.sampleBodyHint", { placeholder: "{{message}}" }),
        savePointer: t("milestone.savePointer"),
        savingPointer: t("milestone.savingPointer"),
        explainTitle: t("milestone.explainTitle"),
        explainText: t("milestone.explainText"),
        excerpt: t("milestone.excerpt"),
        explanation: t("milestone.explanation"),
        explain: t("milestone.explain"),
        explaining: t("milestone.explaining"),
        comingSoon: t("milestone.comingSoon"),
    }
}
