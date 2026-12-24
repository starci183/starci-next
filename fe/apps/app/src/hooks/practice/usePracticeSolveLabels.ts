"use client"

import { useFormatter, useTranslations } from "next-intl"
import type { PracticeResultWords } from "@/modules/practice-result"
import { verdictOf } from "@/modules/practice-verdict"
import { practicePatternPath, practiceProblemPath } from "@/modules/routes"
import type { PracticeProblemView, PracticeSolveView, PracticeSubmissionView } from "@/modules/types"
import { codeCopyWordsOf, stripLeadingHeading, type CodeCopyWords } from "./practice.shared"
import type { PracticeSubmissionRow } from "./usePracticeSolveScreen"

/** The three tabs of the page. */
export type PracticeSolveTab = "problem" | "submissions" | "solution"

/** The words of the page that no data names. */
export type PracticeSolveLabels = CodeCopyWords & {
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
    readonly examples: string
    readonly input: string
    readonly output: string
    readonly diagram: string
    readonly diagramError: string
    readonly hintsTitle: string
    readonly hintsNote: string
    readonly hintsReveal: string
    readonly hintsSummary: string
    readonly hintStep: (step: number) => string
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
}

type SolveTranslator = ReturnType<typeof useTranslations<"app.practice.solve">>
type ResultTranslator = ReturnType<typeof useTranslations<"app.practice.result">>
type VerdictTranslator = ReturnType<typeof useTranslations<"app.practice.verdict">>

const solveLabelsOf = (t: SolveTranslator, result: ResultTranslator): Omit<PracticeSolveLabels, keyof CodeCopyWords> => ({
    breadcrumbs: t("breadcrumbs"),
    catalog: t("catalog"),
    tabsLabel: t("tabsLabel"),
    tabs: { problem: t("tabs.problem"), submissions: t("tabs.submissions"), solution: t("tabs.solution") },
    run: t("run"),
    submit: t("submit"),
    judging: t("judging"),
    next: t("next"),
    problemTitle: t("problemTitle"),
    editorTitle: t("editorTitle"),
    language: t("language"),
    code: t("code"),
    judgeNote: t("judgeNote"),
    reset: t("reset"),
    examples: t("examples"),
    input: t("input"),
    output: t("output"),
    diagram: t("diagram"),
    diagramError: t("diagramError"),
    hintsTitle: t("hints.title"),
    hintsNote: t("hints.note"),
    hintsReveal: t("hints.reveal"),
    hintsSummary: "",
    hintStep: (step) => t("hints.step", { step }),
    resultTitle: result("title"),
    compileOutput: result("compileOutput"),
    expected: result("expected"),
    actual: result("actual"),
    tests: result("tests"),
    testsEmpty: result("testsEmpty"),
    solutionResultAction: t("solutionAction"),
    submissionsTitle: t("submissionsTitle"),
    submissionsEmpty: t("submissionsEmpty"),
    submissionsMore: t("submissionsMore"),
    submissionsStart: t("submissionsStart"),
    submissionsFailed: t("submissionsFailed"),
    retry: t("retry"),
    solutionTitle: t("solutionTitle"),
    solutionText: t("solutionText"),
    solutionAction: t("solutionAction"),
    solutionSeenNote: t("solutionSeenNote"),
    solutionFailed: t("solutionFailed"),
    confirmTitle: t("confirmTitle"),
    confirmCancel: t("confirmCancel"),
    confirmAction: t("solutionAction"),
    rateLimited: t("rateLimited"),
    failed: t("failed"),
    hintFailed: t("hintFailed"),
    loadFailedCrumb: t("loadFailedCrumb"),
    loadFailedNote: t("loadFailedNote"),
})

const resultWordsOf = (result: ResultTranslator, verdict: VerdictTranslator): PracticeResultWords => ({
    testStatuses: {},
    example: (position) => result("example", { position }),
    hidden: (position) => result("hidden", { position }),
    notRun: result("notRun"),
    running: result("runningTest"),
    accepted: (passed, total) => result("accepted", { passed, total }),
    acceptedUsage: (usage) => result("acceptedUsage", { usage }),
    acceptedHinted: result("acceptedHinted"),
    failedAt: (each, test) => result(`failedAt.${each}`, { test }),
    hiddenNote: result("hiddenNote"), differsNote: result("differsNote"), passedNote: (passed, total) => result("passedNote", { passed, total }),
    compileError: verdict("compileError"),
    compileNote: result("compileNote"),
    pendingTitle: (done, total) => result("pendingTitle", { done, total }),
    pendingQueued: result("pendingQueued"),
    pendingNote: result("pendingNote"),
    runPassed: result("runPassed"), runNote: (passed, total) => result("runNote", { passed, total }),
    judgeDown: result("judgeDown"),
    judgeDownNote: result("judgeDownNote"),
})

type SubmissionHistoryItem = {
    readonly id: string
    readonly problemTitle: string
    readonly passedCount: number
    readonly totalCount: number
    readonly submittedAt: string
    readonly verdict: string
}

/** Translated labels, result copy, and row mappers for the practice solve screen. */
export type PracticeSolveLabelBundle = {
    readonly t: SolveTranslator
    readonly labels: PracticeSolveLabels
    readonly words: PracticeResultWords
    readonly viewOf: (
        each: PracticeProblemView,
        usedHints: number,
        position: number,
        siblingCount: number,
        submission: PracticeSubmissionView | undefined,
    ) => PracticeSolveView
    readonly submissionRowOf: (each: SubmissionHistoryItem) => PracticeSubmissionRow
}

/** Resolves all translated labels and view mappers for the practice solve screen. */
export const usePracticeSolveLabels = (): PracticeSolveLabelBundle => {
    const format = useFormatter()
    const t = useTranslations("app.practice.solve")
    const result = useTranslations("app.practice.result")
    const verdict = useTranslations("app.practice.verdict")
    const difficulty = useTranslations("app.practice.difficulty")
    const difficulties: Readonly<Record<string, string>> = { easy: difficulty("easy"), medium: difficulty("medium"), hard: difficulty("hard") }
    return {
        t,
        labels: { ...solveLabelsOf(t, result), ...codeCopyWordsOf(t) },
        words: resultWordsOf(result, verdict),
        viewOf: (each, usedHints, position, siblingCount, submission) => ({
            title: each.title,
            patternTitle: each.patternTitle,
            patternHref: practicePatternPath(each.patternId),
            meta: [difficulties[each.difficulty.toLowerCase()] ?? each.difficulty, t("limits", { seconds: each.timeLimitMs / 1000, memory: Math.round(each.memoryLimitKb / 1024) }), usedHints > 0 ? t("hintsOpened", { count: usedHints }) : "", position < 0 ? "" : t("position", { position: position + 1, total: siblingCount })].filter((part) => part !== "").join(" · "),
            markdown: stripLeadingHeading(each.statementMarkdown),
            examples: each.examples,
            hintsTotal: each.hintsTotal,
            nextHref: each.nextSlug === null ? null : practiceProblemPath(each.nextSlug),
            isAccepted: each.status === "ACCEPTED" || (submission?.kind === "SUBMIT" && submission.verdict === "ACCEPTED"),
        }),
        submissionRowOf: (each) => {
            const { word, state } = verdictOf(each.verdict)
            const key = state === "pending" || state === "running" ? "submissionMetaUnjudged" : "submissionMeta" // unjudged: "0 of 4" would read as failed
            const meta = t(key, { passed: each.passedCount, total: each.totalCount, time: format.dateTime(new Date(each.submittedAt), { dateStyle: "short", timeStyle: "short" }) })
            return { id: each.id, title: each.problemTitle, meta, verdict: verdict(word), state }
        },
    }
}
