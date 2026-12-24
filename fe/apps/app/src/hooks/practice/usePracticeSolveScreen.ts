"use client"

import type { InlineStatusState } from "@starci/grammar/common"
import type { PracticeHintItem, PracticeResultState } from "@starci-next/ui"
import { useLocale } from "next-intl"
import { useState } from "react"
import { hintsOf, resultStateOf } from "@/modules/practice-result"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryPracticeProblemSwr, useQueryPracticeProblemsSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES } from "@/modules/routes"
import { PRACTICE_SOLVE_PLACEHOLDER, type DataSlot, type PracticeSolveView, type SlotLabels } from "@/modules/types"
import { languageOf, languageOptions, type PracticeIssue } from "./practice.shared"
import { usePracticeSolve } from "./usePracticeSolve"
import type { PracticeSolveLabels, PracticeSolveTab } from "./useSolveFixedWords"
import { usePracticeSolveLabels, type PracticeSolveLabelBundle } from "./usePracticeSolveLabels"
import { useSolutionReveal, type SolutionReveal } from "./useSolutionReveal"
import { useSubmissionHistory, type SubmissionHistory } from "./useSubmissionHistory"

export type { PracticeSolveLabels, PracticeSolveTab } from "./useSolveFixedWords"
export type { PracticeSolveView } from "@/modules/types"

/** One past submission of the learner in the pattern, in words. */
export type PracticeSubmissionRow = {
    readonly id: string
    readonly title: string
    readonly meta: string
    readonly verdict: string
    readonly state: InlineStatusState
}

type PracticeSolveStateLanguagesItem = { readonly id: string; readonly label: string }

/** The learner work and the answers on the page, ready to draw. */
export type PracticeSolveState = {
    readonly languages: ReadonlyArray<PracticeSolveStateLanguagesItem>
    readonly language: string
    readonly code: string
    readonly issue: PracticeIssue
    readonly result: PracticeResultState
    readonly hints: ReadonlyArray<PracticeHintItem>
    readonly hintIssue: PracticeIssue
    readonly isBusy: boolean
    readonly isRevealingHint: boolean
    readonly tab: PracticeSolveTab
    readonly submissions: ReadonlyArray<PracticeSubmissionRow>
    readonly submissionsTotal: number
    readonly hasMoreSubmissions: boolean
    readonly isLoadingMoreSubmissions: boolean
    readonly submissionsStatus: "loading" | "failed" | "ready"
    readonly solution: string | null
    /** False when the shown solution was opened before the first Accepted. */
    readonly isSolutionCounted: boolean
    readonly isSolutionPending: boolean
    readonly isSolutionFailed: boolean
    readonly isConfirmOpen: boolean
    readonly confirmText: string
}

type PracticeSolveScreenProps = {
    readonly slot: DataSlot<PracticeSolveView>
    readonly placeholder: PracticeSolveView
    readonly slotLabels: SlotLabels
    readonly labels: PracticeSolveLabels
    readonly state: PracticeSolveState
    readonly catalogHref: string
}

type PracticeSolveScreenOn = {
    readonly retry: () => void
    readonly selectTab: (tab: string) => void
    readonly language: (language: string) => void
    readonly write: (code: string) => void
    readonly reset: () => void
    readonly run: () => void
    readonly submit: () => void
    readonly reveal: () => void
    readonly openSolution: () => void
    readonly confirmSolution: () => void
    readonly cancelSolution: () => void
    readonly moreSubmissions: () => void
    readonly retrySubmissions: () => void
}

/** The solve screen: the resolved problem with its status, the learner work and the commands. */
export type PracticeSolveScreen = {
    readonly props: PracticeSolveScreenProps
    readonly on: PracticeSolveScreenOn
}

/** The learner's past submissions in the pattern, as the page lists them. */
const submissionsStateOf = (
    submissions: SubmissionHistory,
    rowOf: PracticeSolveLabelBundle["submissionRowOf"],
): Pick<
    PracticeSolveState,
    "submissions" | "submissionsTotal" | "hasMoreSubmissions" | "isLoadingMoreSubmissions" | "submissionsStatus"
> => ({
    submissions: submissions.history.map((each) => rowOf(each)),
    submissionsTotal: submissions.history.length,
    hasMoreSubmissions: submissions.hasMore,
    isLoadingMoreSubmissions: submissions.isLoadingMore,
    submissionsStatus: submissions.status,
})

/** The sample solution as the page shows it: the text, whether it counted, and its confirm step. */
const solutionStateOf = (
    answer: SolutionReveal,
): Pick<PracticeSolveState, "solution" | "isSolutionCounted" | "isSolutionPending" | "isSolutionFailed" | "isConfirmOpen"> => ({
    solution: answer.solution,
    isSolutionCounted: answer.isCounted,
    isSolutionPending: answer.isPending,
    isSolutionFailed: answer.isFailed,
    isConfirmOpen: answer.isConfirmOpen,
})

/** The tab a value names; anything else is the statement. */
const tabOf = (value: string): PracticeSolveTab => (value === "submissions" || value === "solution" ? value : "problem")

/** The connected solve screen of one problem: reads it with its pattern, keeps the work of the learner and words every label. */
export const usePracticeSolveScreen = (slug: string): PracticeSolveScreen => {
    const locale = useLocale()
    const { t, labels, words, viewOf, submissionRowOf } = usePracticeSolveLabels()
    const slotLabels = useSlotLabels()(t("emptyTitle"))
    const read = useQueryPracticeProblemSwr(slug, locale)
    const problem = read.data
    const siblings = useQueryPracticeProblemsSwr(problem?.patternId, locale).data ?? []
    const work = usePracticeSolve(slug, problem)
    const [tab, setTab] = useState<PracticeSolveTab>("problem")
    useDocumentTitle(problem === undefined ? undefined : `${problem.title} · ${t("catalog")}`)
    const submissions = useSubmissionHistory(problem?.patternId, locale)
    const usedHints = work.hints.hints.length
    const position = problem === undefined ? -1 : siblings.findIndex((each) => each.slug === problem.slug)
    const isAccepted =
        problem?.status === "ACCEPTED" ||
        submissions.history.some((each) => each.slug === slug && each.verdict === "ACCEPTED")
    const answer = useSolutionReveal({
        slug,
        locale,
        isOpenWithoutAsking: isAccepted,
        isRevealed: problem?.solutionRevealed === true,
        show: () => setTab("solution"),
    })
    return {
        props: {
            slot: mapSlot(slotOfSwr(read), (each) => viewOf(each, position, siblings.length, work.submission)),
            placeholder: PRACTICE_SOLVE_PLACEHOLDER,
            slotLabels: { ...slotLabels, error: t("loadFailedTitle") },
            labels: {
                ...labels,
                hintsSummary: t("hints.summary", { opened: usedHints, total: problem?.hintsTotal ?? 3 }),
            },
            state: {
                languages: languageOptions(),
                language: work.draft.language,
                code: work.draft.code,
                issue: work.issue,
                result: resultStateOf(work.submission, work.isStarting, usedHints, words),
                hints: hintsOf(work.hints.hints),
                hintIssue: work.hints.issue,
                isBusy: work.isBusy,
                isRevealingHint: work.hints.isRevealing,
                tab,
                ...submissionsStateOf(submissions, submissionRowOf),
                ...solutionStateOf(answer),
                confirmText: t(usedHints >= (problem?.hintsTotal ?? 3) ? "confirmAllHints" : "confirmSomeHints", {
                    used: usedHints,
                    total: problem?.hintsTotal ?? 3,
                }),
            },
            catalogHref: APP_ROUTES.practice,
        },
        on: {
            retry: () => void read.mutate(),
            selectTab: (value) => {
                const next = tabOf(value)
                setTab(next)
                if (next === "submissions") submissions.refresh()
            },
            language: (id) => {
                const next = languageOf(id)
                if (next !== undefined) work.draft.chooseLanguage(next)
            },
            write: work.draft.write,
            reset: work.draft.reset,
            run: work.run,
            submit: work.submit,
            reveal: work.hints.reveal,
            openSolution: answer.open,
            confirmSolution: answer.confirm,
            cancelSolution: answer.cancel,
            moreSubmissions: submissions.more,
            retrySubmissions: submissions.refresh,
        },
    }
}
