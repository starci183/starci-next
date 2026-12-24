import type { InlineStatusState } from "@starci/grammar/common"
import type { PracticeHintItem } from "../PracticeHints"
import type { PracticeExample } from "../PracticeProblemPanel"
import type { PracticeResultState } from "../PracticeResult"
import type { DataSlot, SlotLabels } from "../SlotView"

/** Issue state for run/submit or hint requests. */
export type PracticeSolveIssue = "none" | "rateLimited" | "other"

/** Active tab on the practice solve screen. */
export type PracticeSolveTab = "problem" | "submissions" | "solution"

/** Resolved problem content rendered inside the solve slot. */
export interface PracticeSolveView {
    readonly title: string
    readonly patternTitle: string
    readonly patternHref: string
    readonly meta: string
    readonly markdown: string
    readonly examples: ReadonlyArray<PracticeExample>
    readonly hintsTotal: number
    readonly nextHref: string | null
    readonly isAccepted: boolean
}

interface PracticeSubmissionRow {
    readonly id: string
    readonly title: string
    readonly meta: string
    readonly verdict: string
    readonly state: InlineStatusState
}

interface PracticeSolveLanguageOption {
    readonly id: string
    readonly label: string
}

interface PracticeSolveLabels {
    readonly breadcrumbs: string
    readonly catalog: string
    readonly tabsLabel: string
    readonly tabs: Readonly<Record<PracticeSolveTab, string>>
    readonly run: string
    readonly submit: string
    readonly judging: string
    readonly next: string
    readonly problemTitle: string
    readonly editorTitle: string
    readonly language: string
    readonly code: string
    readonly judgeNote: string
    readonly reset: string
    readonly resetTitle: string
    readonly resetText: string
    readonly resetConfirm: string
    readonly resetKeep: string
    readonly examples: string
    readonly input: string
    readonly output: string
    readonly diagram: string
    readonly diagramError: string
    readonly hintsTitle: string
    readonly hintsNote: string
    readonly hintsReveal: string
    readonly hintsSummary: string
    readonly resultTitle: string
    readonly compileOutput: string
    readonly expected: string
    readonly actual: string
    readonly tests: string
    readonly testsEmpty: string
    readonly solutionResultAction: string
    readonly submissionsTitle: string
    readonly submissionsEmpty: string
    readonly submissionsMore: string
    readonly submissionsStart: string
    readonly submissionsFailed: string
    readonly retry: string
    readonly solutionTitle: string
    readonly solutionText: string
    readonly solutionAction: string
    readonly solutionSeenNote: string
    readonly solutionFailed: string
    readonly confirmTitle: string
    readonly confirmCancel: string
    readonly confirmAction: string
    readonly rateLimited: string
    readonly failed: string
    readonly hintFailed: string
    readonly loadFailedCrumb: string
    readonly loadFailedNote: string
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

interface PracticeSolveState {
    readonly languages: ReadonlyArray<PracticeSolveLanguageOption>
    readonly language: string
    readonly code: string
    readonly issue: PracticeSolveIssue
    readonly result: PracticeResultState
    readonly hints: ReadonlyArray<PracticeHintItem>
    readonly hintIssue: PracticeSolveIssue
    readonly isBusy: boolean
    readonly isRevealingHint: boolean
    readonly tab: PracticeSolveTab
    readonly submissions: ReadonlyArray<PracticeSubmissionRow>
    readonly submissionsTotal: number
    readonly hasMoreSubmissions: boolean
    readonly isLoadingMoreSubmissions: boolean
    /** Where the read of the history stands: its own region, not the page. */
    readonly submissionsStatus: "loading" | "failed" | "ready"
    readonly solution: string | null
    /** False when the shown solution was opened before the first Accepted. */
    readonly isSolutionCounted: boolean
    readonly isSolutionPending: boolean
    readonly isSolutionFailed: boolean
    readonly isConfirmOpen: boolean
    readonly confirmText: string
    /** The question before the starter code replaces what the learner wrote. */
    readonly isResetOpen: boolean
}

interface PracticeSolveData {
    readonly slot: DataSlot<PracticeSolveView>
    readonly placeholder: PracticeSolveView
    readonly slotLabels: SlotLabels
    readonly labels: PracticeSolveLabels
    readonly state: PracticeSolveState
    readonly catalogHref: string
}

interface PracticeSolveHandlers {
    readonly retry: () => void
    readonly selectTab: (tab: string) => void
    readonly language: (language: string) => void
    readonly write: (code: string) => void
    readonly askReset: () => void
    readonly confirmReset: () => void
    readonly cancelReset: () => void
    readonly run: () => void
    readonly submit: () => void
    readonly reveal: () => void
    readonly openSolution: () => void
    readonly confirmSolution: () => void
    readonly cancelSolution: () => void
    readonly moreSubmissions: () => void
    readonly retrySubmissions: () => void
    readonly hintStep: (step: number) => string
}

/** Props for {@link PracticeSolveBase}: the resolved screen of one problem. */
export interface PracticeSolveBaseProps {
    readonly props: PracticeSolveData
    readonly on: PracticeSolveHandlers
}
