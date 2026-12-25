"use client"

import { useTranslations } from "next-intl"
import type { CourseCaseLoopLabels } from "@starci-next/ui"
import type { CourseLoopKind, CourseLoopWords } from "@/modules/course-lesson"
import { useCourseNarrationWords } from "./useCourseNarrationWords"

/** The words of the two loop pages: the labels a loop draws with and the words its builders need. */
export type CourseLoopLabels = {
    readonly words: CourseLoopWords
    /** The labels of one loop, with how many of its cases are green. */
    readonly labelsOf: (kind: CourseLoopKind, green: number, total: number, assisted: number) => CourseCaseLoopLabels
}

type LessonTranslator = ReturnType<typeof useTranslations<"app.courseLesson">>

const loopCaseLabelsOf = (
    t: LessonTranslator,
    kind: CourseLoopKind,
    green: number,
    total: number,
    assisted: number,
): CourseCaseLoopLabels => ({
    listTitle:
        kind === "happy"
            ? t("loop.happyTitle", { green, total, assisted })
            : t("loop.unhappyTitle", { green, total, assisted }),
    countLine: t("loop.countLine", { green, total, assisted }),
    empty: t("loop.empty"),
    situationTitle: t("loop.situationTitle"),
    checkTitle: t("loop.checkTitle"),
    stuckTitle: t("loop.stuckTitle"),
    solutionFileTitle: t("loop.solutionFileTitle"),
    invariantsTitle: t("loop.invariantsTitle"),
    noInvariants: t("loop.noInvariants"),
    chaosTitle: t("loop.chaosTitle"),
    noChaos: t("loop.noChaos"),
    hintsTitle: t("loop.hintsTitle"),
    openHint: (level) => t("loop.openHint", { level }),
    predictSkip: t("loop.predict.skip"),
    copy: { copy: t("copy.copy"), copied: t("copy.copied"), copyFailed: t("copy.failed") },
    beforeAfter: {
        storyTitle: t("loop.beforeAfter.storyTitle"),
        brokenTitle: t("loop.beforeAfter.brokenTitle"),
        fixTitle: t("loop.beforeAfter.fixTitle"),
        fixLocked: t("loop.beforeAfter.fixLocked"),
        beforeTitle: t("loop.beforeAfter.beforeTitle"),
        afterTitle: t("loop.beforeAfter.afterTitle"),
        resultLabel: t("loop.beforeAfter.resultLabel"),
        gainLabel: t("loop.beforeAfter.gainLabel"),
        ideaTitle: t("loop.beforeAfter.ideaTitle"),
    },
})

/** Resolves every word of the happy and unhappy loops once. */
export const useCourseLoopLabels = (): CourseLoopLabels => {
    const t = useTranslations("app.courseLesson")
    const narration = useCourseNarrationWords()
    const words: CourseLoopWords = {
        status: {
            green: t("status.green"),
            red: t("status.red"),
            error: t("status.error"),
            open: t("status.open"),
            locked: t("status.locked"),
        },
        lockedNote: {
            happy: t("loop.lockedNoteHappy"),
            firstQuestion: t("loop.lockedNoteFirst"),
            question: t("loop.lockedNote"),
        },
        runTitle: t("loop.runTitle"),
        runNote: t("loop.runNote"),
        diffTitle: t("loop.diffTitle"),
        diffNote: t("loop.diffNote"),
        resetTitle: t("loop.resetTitle"),
        resetNote: t("loop.resetNote"),
        resetWarning: (caseId) => t("loop.resetWarning", { caseId }),
        hintTitle: (level) => t("loop.hintTitle", { level }),
        timeline: {
            title: t("loop.timeline.title"),
            kind: {
                request: t("loop.timeline.kind.request"),
                response: t("loop.timeline.kind.response"),
                chaos: t("loop.timeline.kind.chaos"),
                db: t("loop.timeline.kind.db"),
            },
            failed: t("loop.timeline.failed"),
            noResponse: t("loop.timeline.noResponse"),
        },
        assistedLabel: t("status.assisted"),
        hintLocked: t("loop.hintLocked"),
        predict: {
            guessed: (guess) => t("loop.predict.guessed", { guess }),
            told: (guess, actual) => t("loop.predict.told", { guess, actual }),
            toldOnly: (actual) => t("loop.predict.toldOnly", { actual }),
        },
        happyIntro: t("loop.happyIntro"),
        unhappyIntro: t("loop.unhappyIntro"),
        progress: (kind, green, total, assisted) =>
            kind === "happy"
                ? t("loop.happyProgress", { green, total, assisted })
                : t("loop.unhappyProgress", { green, total, assisted }),
        narration,
    }
    return { words, labelsOf: (kind, green, total, assisted) => loopCaseLabelsOf(t, kind, green, total, assisted) }
}
