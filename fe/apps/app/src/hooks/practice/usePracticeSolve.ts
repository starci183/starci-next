"use client"

import { useTranslations } from "next-intl"
import { useCallback, useState } from "react"
import { useMutatePracticeRunSwr, useMutatePracticeSubmitSwr, useQueryPracticeSubmissionSwr } from "@/hooks/swr"
import { isUnsettled } from "@/modules/practice-result"
import { useRefusalToast } from "@/modules/toast"
import type { PracticeProblemView, PracticeSubmissionView } from "@/modules/types"
import { usePracticeDraft, type PracticeDraft } from "./usePracticeDraft"
import { usePracticeHints, type PracticeHintLadder } from "./usePracticeHints"
import { issueOf, type PracticeIssue } from "./practice.shared"

/** What the solve screen holds and does: the editor, the last run with the judge's answer, the hint ladder and the run limit. */
export type PracticeWork = {
    readonly draft: PracticeDraft
    readonly hints: PracticeHintLadder
    readonly submission: PracticeSubmissionView | undefined
    /** True from the press of run or submit until the first answer arrives. */
    readonly isStarting: boolean
    /** True while the judge is still on the last run or submission. */
    readonly isBusy: boolean
    readonly issue: Exclude<PracticeIssue, "other">
    readonly run: () => void
    readonly submit: () => void
}

/**
 * The work of one learner on one problem: the draft per language, the run and the submission (the door waits for the judge a
 * while, then the answer is polled until it settles) and the hint ladder. A rejected call is told by a toast; a run limit, which lasts, stays on
 * the page. The stable code decides which.
 */
export const usePracticeSolve = (slug: string, problem: PracticeProblemView | undefined): PracticeWork => {
    const draft = usePracticeDraft(slug, problem)
    const hints = usePracticeHints(slug, problem)
    const { trigger: triggerRun, isMutating: isRunning } = useMutatePracticeRunSwr()
    const { trigger: triggerSubmit, isMutating: isSubmitting } = useMutatePracticeSubmitSwr()
    const [submissionId, setSubmissionId] = useState<string | undefined>(undefined)
    const [issue, setIssue] = useState<Exclude<PracticeIssue, "other">>("none")
    const polled = useQueryPracticeSubmissionSwr(submissionId)
    const t = useTranslations("app.practice.solve")
    const refuse = useRefusalToast()
    const send = useCallback(
        async (kind: "run" | "submit"): Promise<void> => {
            setIssue("none")
            try {
                const trigger = kind === "run" ? triggerRun : triggerSubmit
                const queued = await trigger({ slug, language: draft.language, source: draft.code })
                setSubmissionId(queued.id)
            } catch (error: unknown) {
                const refused = issueOf(error)
                if (refused === "rateLimited") setIssue(refused)
                else refuse({ title: t("failed") })
            }
        },
        [triggerRun, triggerSubmit, slug, draft.language, draft.code, refuse, t],
    )
    const isStarting = isRunning || isSubmitting
    return {
        draft,
        hints,
        submission: polled.data,
        isStarting,
        isBusy: isStarting || isUnsettled(polled.data),
        issue,
        run: () => void send("run"),
        submit: () => void send("submit"),
    }
}
