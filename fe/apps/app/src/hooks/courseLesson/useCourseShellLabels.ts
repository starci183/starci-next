"use client"

import { useTranslations } from "next-intl"
import { useCourseArchitectureLabels } from "./useCourseArchitectureLabels"
import type { CoursePage } from "@/modules/course-lesson"

/** A notice above a page: what is the case, what to do about it and the one way to do it. */
export type CourseNoticeWords = {
    readonly title: string
    readonly text: string
    readonly action: string
}

type CourseShellLabelsHintFailure = {
        readonly premium: CourseNoticeWords
        readonly other: CourseNoticeWords
        readonly dismiss: string
    }

type CountsInput = {
        readonly services: number
        readonly happy: number
        readonly unhappy: number
        readonly green: number
        readonly assisted: number
        readonly total: number
    }

type CourseShellLabelsMissing = {
        readonly setup: CourseNoticeWords
        readonly happy: (count: number) => CourseNoticeWords
        readonly unhappy: (count: number) => CourseNoticeWords
        readonly submit: (count: number) => CourseNoticeWords
    }

/** The words around the pages: the header band, the page tabs, the leads of the lab pages, the notices of a page reached early and of a hint that failed. */
export type CourseShellLabels = {
    readonly title: (lab: string) => string
    readonly meta: (counts: CountsInput) => string
    readonly breadcrumbs: string
    readonly essentials: string
    readonly tabsLabel: string
    readonly pages: Readonly<Record<CoursePage, string>>
    /** The command that goes on from a page; the last page has none. */
    readonly next: Readonly<Partial<Record<CoursePage, string>>>
    readonly nextLesson: string
    readonly upgrade: string
    readonly signIn: string
    /** The line under the notice a reader without the plan, or not signed in, sees instead of the lesson. */
    readonly forbiddenGuest: string
    readonly forbiddenPremium: string
    readonly errorText: string
    /** What a page reached before the one it needs says; `count` is how many cases are not green yet. */
    readonly missing: CourseShellLabelsMissing
    readonly hintFailure: CourseShellLabelsHintFailure
}

/** Resolves the words around the pages once. */
export const useCourseShellLabels = (): CourseShellLabels => {
    const t = useTranslations("app.courseLesson")
    // The Architecture page's words live in their own namespace; the normal cases now lead to it, and it leads to the first question.
    const architecture = useCourseArchitectureLabels()
    return {
        title: (lab) => t("shell.title", { lab }),
        meta: (counts) => t("shell.meta", counts),
        breadcrumbs: t("shell.breadcrumbs"),
        essentials: t("shell.essentials"),
        tabsLabel: architecture.tabsLabel,
        pages: {
            intro: t("pages.intro"),
            setup: t("pages.setup"),
            architecture: architecture.tab,
            happy: t("pages.happy"),
            unhappy: t("pages.unhappy"),
            pattern: t("pages.pattern"),
            submit: t("pages.submit"),
            audit: t("audit.tab"),
        },
        next: {
            intro: t("next.intro"),
            setup: architecture.nextFromSetup,
            architecture: t("next.architecture"),
            happy: t("next.happy"),
        },
        nextLesson: t("next.lesson"),
        upgrade: t("shell.upgrade"),
        signIn: t("shell.signIn"),
        forbiddenGuest: t("shell.forbiddenGuest"),
        forbiddenPremium: t("shell.forbiddenPremium"),
        errorText: t("error.text"),
        missing: {
            setup: { title: t("missing.setupTitle"), text: t("missing.setupText"), action: t("missing.setupAction") },
            happy: (count) => ({
                title: t("missing.happyTitle", { count }),
                text: t("missing.happyText"),
                action: t("missing.happyAction"),
            }),
            unhappy: (count) => ({
                title: t("missing.unhappyTitle", { count }),
                text: t("missing.unhappyText"),
                action: t("missing.unhappyAction"),
            }),
            submit: (count) => ({
                title: t("missing.submitTitle", { count }),
                text: t("missing.submitText"),
                action: t("missing.submitAction"),
            }),
        },
        hintFailure: {
            premium: {
                title: t("hintFailure.premiumTitle"),
                text: t("hintFailure.premiumText"),
                action: t("hintFailure.premiumAction"),
            },
            other: { title: t("hintFailure.otherTitle"), text: t("hintFailure.otherText"), action: "" },
            dismiss: t("hintFailure.dismiss"),
        },
    }
}
