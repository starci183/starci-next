"use client"

import type { InlineStatusState } from "@starci/grammar/common"
import type { PracticeHintItem, PracticeResultState } from "@starci-next/ui"
import { useLocale } from "next-intl"
import { useState } from "react"
import { hintsOf, resultStateOf } from "@/modules/practice-result"
import { mapSlot, slotOfSwr, useSlotLabels } from "@/hooks/slot"
import {
    useMutatePracticeSolutionSwr,
    useQueryPracticeProblemSwr,
    useQueryPracticeProblemsSwr,
    useQueryPracticeSubmissionsSwr,
} from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { APP_ROUTES } from "@/modules/routes"
import type { DataSlot, PracticeSolveView, SlotLabels } from "@/modules/types"
import { languageOf, languageOptions, listOf, type PracticeIssue } from "./practice.shared"
import { usePracticeSolve } from "./usePracticeSolve"
import { usePracticeSolveLabels, type PracticeSolveLabels, type PracticeSolveTab } from "./usePracticeSolveLabels"

export type { PracticeSolveLabels, PracticeSolveTab } from "./usePracticeSolveLabels"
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

/** The fake problem the skeleton draws while the first read runs. */
const PRACTICE_SOLVE_PLACEHOLDER: PracticeSolveView = {
    title: "xxxxxxxxxxxxxx",
    patternTitle: "xxxxxx",
    patternHref: "/",
    meta: "xxxxxxxx · xxxxxxxx · xxxxxxxx",
    markdown:
        "xxxxxxxx xxxxxxx xxxxxxxxx xxxxxx xxxxxxxx xxxxxxx xxxxxxxxx xxxxxx xxxxxxxx xxxxxxx xxxxxxxxx xxxxxxx xxxxxx xxxxxxxxx xxxxxxxx xxxxxxx",
    examples: [{ input: "xxxxxxxxxxxxxx", output: "xx" }],
    hintsTotal: 3,
    nextHref: null,
    isAccepted: false,
}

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
    const { trigger: triggerSolution, isMutating: isSolutionPending } = useMutatePracticeSolutionSwr()
    const [tab, setTab] = useState<PracticeSolveTab>("problem")
    const [solution, setSolution] = useState<string | null>(null)
    const [isSolutionFailed, setIsSolutionFailed] = useState(false)
    const [isConfirmOpen, setIsConfirmOpen] = useState(false)
    useDocumentTitle(problem === undefined ? undefined : `${problem.title} · ${t("catalog")}`)
    const submissionsRead = useQueryPracticeSubmissionsSwr(problem?.patternId, locale)
    const pages = listOf(submissionsRead.data)
    const history = pages.flatMap((page) => page.items)
    const usedHints = work.hints.hints.length
    const historyStatus = submissionsRead.error === undefined ? "loading" : "failed"
    const position = problem === undefined ? -1 : siblings.findIndex((each) => each.slug === problem.slug)
    const isAccepted = problem?.status === "ACCEPTED" || history.some((each) => each.slug === slug && each.verdict === "ACCEPTED")
    const reveal = async (): Promise<void> => {
        setIsSolutionFailed(false); setIsConfirmOpen(false)
        try {
            const revealed = await triggerSolution({ slug, locale })
            setSolution(revealed.solution); setTab("solution")
        } catch { setIsSolutionFailed(true) }
    }
    const openSolution = (): void => {
        setTab("solution")
        if (solution !== null || problem?.solutionRevealed === true) return
        if (isAccepted) void reveal()
        else setIsConfirmOpen(true)
    }
    return {
        props: {
            slot: mapSlot(slotOfSwr(read), (each) => viewOf(each, usedHints, position, siblings.length, work.submission)),
            placeholder: PRACTICE_SOLVE_PLACEHOLDER,
            slotLabels: { ...slotLabels, error: t("loadFailedTitle") },
            labels: { ...labels, hintsSummary: t("hints.summary", { opened: usedHints, total: problem?.hintsTotal ?? 3 }) },
            state: {
                languages: languageOptions(), language: work.draft.language, code: work.draft.code, issue: work.issue,
                result: resultStateOf(work.submission, work.isStarting, usedHints, words),
                hints: hintsOf(work.hints.hints), hintIssue: work.hints.issue,
                isBusy: work.isBusy, isRevealingHint: work.hints.isRevealing, tab,
                submissions: history.map((each) => submissionRowOf(each)), submissionsTotal: history.length,
                hasMoreSubmissions: pages.length > 0 && pages.at(-1)?.nextCursor !== null,
                isLoadingMoreSubmissions: submissionsRead.isValidating,
                submissionsStatus: submissionsRead.data === undefined ? historyStatus : "ready",
                solution, isSolutionPending, isSolutionFailed, isConfirmOpen,
                confirmText: t(usedHints >= (problem?.hintsTotal ?? 3) ? "confirmAllHints" : "confirmSomeHints", { used: usedHints, total: problem?.hintsTotal ?? 3 }),
            },
            catalogHref: APP_ROUTES.practice,
        },
        on: {
            retry: () => void read.mutate(),
            selectTab: (value) => { const next = tabOf(value); setTab(next); if (next === "submissions") void submissionsRead.mutate() },
            language: (id) => { const next = languageOf(id); if (next !== undefined) work.draft.chooseLanguage(next) },
            write: work.draft.write, reset: work.draft.reset, run: work.run, submit: work.submit, reveal: work.hints.reveal,
            openSolution, confirmSolution: () => void reveal(), cancelSolution: () => setIsConfirmOpen(false),
            moreSubmissions: () => void submissionsRead.setSize(submissionsRead.size + 1),
            retrySubmissions: () => void submissionsRead.mutate(),
        },
    }
}
