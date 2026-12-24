"use client"

import { useTranslations } from "next-intl"
import type { CourseAuditLabels } from "@starci-next/ui"
import type { CourseAuditWords } from "@/modules/course-lesson"

/** What the dev-only Audit tab draws with and what its builders map the record's codes onto. */
export type CoursePageLabelsAudit = { readonly labels: CourseAuditLabels; readonly words: CourseAuditWords }

/** Words the Audit tab from the lesson catalog; `day` writes a record's date. */
export const useCourseAuditLabels = (day: (iso: string) => string): CoursePageLabelsAudit => {
    const t = useTranslations("app.courseLesson")
    return auditSectionOf(t, day)
}

const auditSectionOf = (
    t: ReturnType<typeof useTranslations<"app.courseLesson">>,
    day: (iso: string) => string,
): CoursePageLabelsAudit => ({
    labels: {
        emptyTitle: t("audit.emptyTitle"),
        emptyText: t("audit.emptyText"),
        pathsTitle: t("audit.pathsTitle"),
        paths: {
            number: t("audit.paths.number"),
            path: t("audit.paths.path"),
            kind: t("audit.paths.kind"),
            fault: t("audit.paths.fault"),
            proves: t("audit.paths.proves"),
            shift: t("audit.paths.shift"),
            impact: t("audit.paths.impact"),
            mechanical: t("audit.paths.mechanical"),
        },
        mechanicalMark: t("audit.mechanicalMark"),
        pagesTitle: t("audit.pagesTitle"),
        casesTitle: t("audit.casesTitle"),
        questionLabel: t("audit.questionLabel"),
        conditionsLabel: t("audit.conditionsLabel"),
        hintsLabel: t("audit.hintsLabel"),
        expectedTitle: t("audit.expectedTitle"),
        expectedEmpty: t("audit.expectedEmpty"),
        learnsLabel: t("audit.learnsLabel"),
        shiftLabel: t("audit.shiftLabel"),
        interviewLabel: t("audit.interviewLabel"),
        warningsTitle: t("audit.warningsTitle"),
        topTitle: t("audit.topTitle"),
        allTitle: t("audit.allTitle"),
        findingsEmpty: t("audit.findingsEmpty"),
        findingsCount: (count) => t("audit.findingsCount", { count }),
        whyLabel: t("audit.whyLabel"),
        fixLabel: t("audit.fixLabel"),
    },
    words: {
        verdict: { de: t("audit.verdict.de"), vap: t("audit.verdict.vap"), matDau: t("audit.verdict.mat-dau") },
        kind: { lint: t("audit.kind.lint"), edit: t("audit.kind.bien-tap") },
        status: { open: t("audit.status.open"), fixed: t("audit.status.fixed"), deferred: t("audit.status.deferred") },
        impact: { high: t("audit.impact.high"), medium: t("audit.impact.medium"), low: t("audit.impact.low") },
        caseKind: { happy: t("audit.caseKind.happy"), unhappy: t("audit.caseKind.unhappy") },
        pathKind: { happy: t("audit.pathKind.happy"), unhappy: t("audit.pathKind.unhappy") },
        pathNoFault: t("audit.pathNoFault"),
        pathImpact: {
            high: t("audit.pathImpact.high"),
            medium: t("audit.pathImpact.medium"),
            low: t("audit.pathImpact.low"),
        },
        mechanicalTitle: t("audit.mechanicalTitle"),
        mechanicalText: t("audit.mechanicalText"),
        guessTitle: t("audit.guessTitle"),
        rail: {
            title: t("audit.rail.title"),
            findingsOpen: t("audit.rail.findingsOpen"),
            findingsFixed: t("audit.rail.findingsFixed"),
            lint: t("audit.rail.lint"),
            edit: t("audit.rail.edit"),
            casesHigh: t("audit.rail.casesHigh"),
            casesMedium: t("audit.rail.casesMedium"),
            casesLow: t("audit.rail.casesLow"),
            mechanical: t("audit.rail.mechanical"),
            checked: t("audit.rail.checked"),
            day,
            readerTitle: t("audit.rail.readerTitle"),
            prerequisitesTitle: t("audit.rail.prerequisitesTitle"),
        },
    },
})
