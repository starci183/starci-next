"use client"

import { useLocale, useTranslations } from "next-intl"
import { plainLineOf } from "@/hooks/experience"
import { useQueryProjectCodeReadSwr, useQueryProjectCvPreviewSwr } from "@/hooks/swr"
import type { CodeReadRubricRow, CvPreviewView } from "@/modules/types"

/** What the evidence door adds to a concept beyond the milestone read: the rubric of the AI code read and the CV line the concept earns. */
export type ConceptEvidenceExtras = {
    readonly rubric: ReadonlyArray<CodeReadRubricRow>
    readonly cv: CvPreviewView | undefined
}

/** The concept of one project the extras are read for. */
type ExtrasTarget = { readonly projectId: string; readonly conceptId: string }

const verdictOf = (raw: string): CodeReadRubricRow["verdict"] => {
    if (raw === "met" || raw === "partial" || raw === "missing") return raw
    return "missing"
}

/** The rubric of the latest AI code read of the concept and the CV line it earns, read from the back end's `projectCodeRead` and `projectCvPreview`. */
export const useConceptEvidenceExtras = (target: ExtrasTarget): ConceptEvidenceExtras => {
    const t = useTranslations("app.projects.concept")
    const locale = useLocale()
    const codeRead = useQueryProjectCodeReadSwr({ ...target, locale })
    const cv = useQueryProjectCvPreviewSwr({
        projectId: target.projectId,
        conceptId: target.conceptId,
        milestoneId: null,
        locale,
    })
    const preview = cv.data
    const criteria = codeRead.data?.criteria
    return {
        rubric:
            criteria === undefined
                ? []
                : criteria.map((criterion) => ({
                      id: criterion.criterionId,
                      text: criterion.criterion,
                      verdict: verdictOf(criterion.verdict),
                  })),
        cv:
            preview === undefined || preview.text === null
                ? undefined
                : {
                      text: plainLineOf(preview.text),
                      isProved: preview.proved,
                      evidence: t("cvEvidence", {
                          items: preview.evidence.map((link) => `${link.kind} · ${link.ref}`).join("; "),
                      }),
                  },
    }
}
