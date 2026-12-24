"use client"

import { useFormatter, useTranslations } from "next-intl"
import type { PracticeResultWords } from "@/modules/practice-result"
import { verdictOf } from "@/modules/practice-verdict"
import { practicePatternPath, practiceProblemPath } from "@/modules/routes"
import type { PracticeProblemView, PracticeSolveView, PracticeSubmissionView } from "@/modules/types"
import { codeCopyWordsOf, stripLeadingHeading } from "./practice.shared"
import { useSolveFixedWords, type PracticeSolveLabels } from "./useSolveFixedWords"
import type { PracticeSubmissionRow } from "./usePracticeSolveScreen"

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
    readonly t: ReturnType<typeof useTranslations<"app.practice.solve">>
    readonly labels: PracticeSolveLabels
    readonly words: PracticeResultWords
    readonly viewOf: (
        each: PracticeProblemView,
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
    const { fixed, words } = useSolveFixedWords()
    const verdict = useTranslations("app.practice.verdict")
    const difficulty = useTranslations("app.practice.difficulty")
    const difficulties: Readonly<Record<string, string>> = {
        easy: difficulty("easy"),
        medium: difficulty("medium"),
        hard: difficulty("hard"),
    }
    return {
        t,
        labels: { ...fixed, ...codeCopyWordsOf(t) },
        words,
        viewOf: (each, position, siblingCount, submission) => ({
            title: each.title,
            patternTitle: each.patternTitle,
            patternHref: practicePatternPath(each.patternId),
            meta: [
                difficulties[each.difficulty.toLowerCase()] ?? each.difficulty,
                t("limits", { seconds: each.timeLimitMs / 1000, memory: Math.round(each.memoryLimitKb / 1024) }),
                position < 0 ? "" : t("position", { position: position + 1, total: siblingCount }),
            ]
                .filter((part) => part !== "")
                .join(" · "),
            markdown: stripLeadingHeading(each.statementMarkdown),
            examples: each.examples,
            hintsTotal: each.hintsTotal,
            nextHref: each.nextSlug === null ? null : practiceProblemPath(each.nextSlug),
            isAccepted:
                each.status === "ACCEPTED" || (submission?.kind === "SUBMIT" && submission.verdict === "ACCEPTED"),
        }),
        submissionRowOf: (each) => {
            const { word, state } = verdictOf(each.verdict)
            const key = state === "pending" || state === "running" ? "submissionMetaUnjudged" : "submissionMeta" // unjudged: "0 of 4" would read as failed
            const meta = t(key, {
                passed: each.passedCount,
                total: each.totalCount,
                time: format.dateTime(new Date(each.submittedAt), { dateStyle: "short", timeStyle: "short" }),
            })
            return { id: each.id, title: each.problemTitle, meta, verdict: verdict(word), state }
        },
    }
}
