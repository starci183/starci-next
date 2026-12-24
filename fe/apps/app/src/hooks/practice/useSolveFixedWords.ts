"use client"

import { useTranslations } from "next-intl"
import type { PracticeResultWords } from "@/modules/practice-result"
import type { CodeCopyWords } from "./practice.shared"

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

/** The fixed words of the solve page from the two catalogs. */
const solveLabelsOf = (
    t: SolveTranslator,
    result: ResultTranslator,
): Omit<PracticeSolveLabels, keyof CodeCopyWords> => ({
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
    resetTitle: t("resetTitle"),
    resetText: t("resetText"),
    resetConfirm: t("resetConfirm"),
    resetKeep: t("resetKeep"),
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

/** The words a judged or running submission is told with. */
const resultWordsOf = (result: ResultTranslator, verdict: VerdictTranslator): PracticeResultWords => ({
    passed: result("passed"),
    failed: result("failed"),
    example: (position) => result("example", { position }),
    hidden: (position) => result("hidden", { position }),
    notRun: result("notRun"),
    running: result("runningTest"),
    accepted: (passed, total) => result("accepted", { passed, total }),
    acceptedUsage: (usage) => result("acceptedUsage", { usage }),
    acceptedHinted: result("acceptedHinted"),
    failedAt: (each, test) => result(`failedAt.${each}`, { test }),
    hiddenNote: result("hiddenNote"),
    differsNote: result("differsNote"),
    passedNote: (passed, total) => result("passedNote", { passed, total }),
    compileError: verdict("compileError"),
    compileNote: result("compileNote"),
    pendingTitle: (done, total) => result("pendingTitle", { done, total }),
    pendingQueued: result("pendingQueued"),
    pendingNote: result("pendingNote"),
    runPassed: result("runPassed"),
    runNote: (passed, total) => result("runNote", { passed, total }),
    judgeDown: result("judgeDown"),
    judgeDownNote: result("judgeDownNote"),
})

/** The words of the solve page no data names, and the words its judged results are told with. */
export type SolveFixedWords = {
    readonly fixed: Omit<PracticeSolveLabels, keyof CodeCopyWords>
    readonly words: PracticeResultWords
}

/** Resolves the fixed words of the solve page from the `app.practice` catalogs. */
export const useSolveFixedWords = (): SolveFixedWords => {
    const t = useTranslations("app.practice.solve")
    const result = useTranslations("app.practice.result")
    const verdict = useTranslations("app.practice.verdict")
    return { fixed: solveLabelsOf(t, result), words: resultWordsOf(result, verdict) }
}
