import {
    COURSE_PAGES,
    EMPTY_AUDIT,
    architectureRailOf,
    architectureViewOf,
    assistedCountOf,
    auditRailOf,
    auditViewOf,
    caseResultOf,
    conceptBriefOf,
    hintsOpenedOf,
    introLabViewOf,
    introViewOf,
    isEverGreen,
    isGreenNow,
    localized,
    loopViewOf,
    missingCountOf,
    notGreenNowCountOf,
    pageAfter,
    patternLabViewOf,
    patternViewOf,
    productionViewOf,
    type CourseCase,
    type CourseCaseTraceRecord,
    type CourseLessonRecord,
    type CourseLessonView,
    type CourseLoopWords,
    type CourseNoticeView,
    type CoursePage,
    type CoursePredictionsRecord,
} from "@/modules/course-lesson"
import type { CourseRead } from "@/hooks/swr"
import { staticsBase } from "@/modules/config"
import type { CourseHintFailure, CourseHints } from "./useCourseHints"
import type { CoursePageLabels } from "./useCoursePageLabels"
import type { CoursePredict } from "./useCoursePredictions"
import type { CourseNoticeWords, CourseShellLabels } from "./useCourseShellLabels"

export { PLACEHOLDER_VIEW } from "@/modules/course-lesson"
export type { CourseLessonRoute, CourseLessonScreen, CourseLessonView, CourseNoticeView } from "@/modules/course-lesson"

const lessonTitleOf = (params: CourseViewParams): string => {
    const entry = params.course?.lessons.find((each) => each.lessonId === params.route.lessonId)
    return entry === undefined ? params.shell.title(params.lesson.lab) : localized(entry.title, params.locale)
}

const noticeOf = (words: CourseNoticeWords, page: CoursePage | undefined, caseId?: string): CourseNoticeView => ({
    title: words.title,
    text: words.text,
    action: page === undefined ? undefined : { label: words.action, page, caseId },
    isPlans: false,
})

const firstOpenOf = (cases: ReadonlyArray<CourseCase>, kind?: "happy" | "unhappy"): CourseCase | undefined =>
    cases.find((each) => (kind === undefined || each.kind === kind) && !isEverGreen(each))

const missingOf = (
    page: CoursePage,
    cases: ReadonlyArray<CourseCase>,
    labPhase: string | undefined,
    shell: CourseShellLabels,
): CourseNoticeView | undefined => {
    if (page === "happy" && labPhase !== undefined && labPhase !== "ready")
        return noticeOf(shell.missing.setup, "setup")
    if (page === "unhappy" && missingCountOf(cases, "happy") > 0) {
        return noticeOf(shell.missing.happy(missingCountOf(cases, "happy")), "happy", firstOpenOf(cases, "happy")?.id)
    }
    if (page === "pattern" && missingCountOf(cases, "unhappy") > 0) {
        return noticeOf(
            shell.missing.unhappy(missingCountOf(cases, "unhappy")),
            "unhappy",
            firstOpenOf(cases, "unhappy")?.id,
        )
    }
    const next = cases.find((each) => !isGreenNow(each))
    if (page === "submit" && next !== undefined) {
        return noticeOf(shell.missing.submit(notGreenNowCountOf(cases)), next.kind, next.id)
    }
    return undefined
}

const hintNoticeOf = (
    failure: CourseHintFailure | undefined,
    shell: CourseShellLabels,
): CourseNoticeView | undefined => {
    if (failure === undefined) return undefined
    if (failure === "other") return noticeOf(shell.hintFailure.other, undefined)
    const { premium } = shell.hintFailure
    return {
        title: premium.title,
        text: premium.text,
        action: { label: premium.action, page: undefined, caseId: undefined },
        isPlans: true,
    }
}

type FaultyOfItem = { readonly file: string; readonly lines: ReadonlyArray<number> }

/** Resolves the learner files and highlighted lines for the active lesson case. */
export const faultyOf = (lesson: CourseLessonRecord, selected: CourseCase | undefined): ReadonlyArray<FaultyOfItem> => {
    const files = lesson.architecture?.files.map((each) => each.path) ?? []
    const paths = files.length === 0 ? [lesson.learnerFile] : files
    const focus = selected?.spec.focus ?? null
    const withFocus = focus === null || paths.includes(focus.file) ? paths : [...paths, focus.file]
    return withFocus.map((file) => ({ file, lines: focus?.file === file ? focus.lines : [] }))
}

type CourseViewParamsRoute = {
    readonly lessonId: string
    readonly page: CoursePage
    readonly caseId: string | undefined
}

/** Inputs required to construct the complete course lesson view model. */
export type CourseViewParams = {
    readonly route: CourseViewParamsRoute
    readonly lesson: CourseLessonRecord
    readonly course: CourseRead | undefined
    readonly cases: ReadonlyArray<CourseCase>
    readonly locale: string
    readonly labPhase: string | undefined
    readonly isPassed: boolean
    readonly hints: CourseHints
    readonly predict: CoursePredict
    readonly predictions: CoursePredictionsRecord
    readonly spentMs: number
    readonly shell: CourseShellLabels
    readonly loopWords: CourseLoopWords
    readonly pages: CoursePageLabels
    readonly trace?: CourseCaseTraceRecord | null | undefined
}

/** Builds the complete lesson view model for the active page and selected case. */
export const viewOf = (params: CourseViewParams): CourseLessonView => {
    const { route, lesson, cases, locale, shell, pages } = params
    const kind = route.page === "happy" ? "happy" : "unhappy"
    const selected = cases.find((each) => each.kind === kind && each.id === route.caseId)
    const isLoop = route.page === "happy" || route.page === "unhappy"
    const next = shell.next[route.page]
    return {
        lessonId: route.lessonId,
        courseId: lesson.lab,
        page: route.page,
        courseTitle: params.course === undefined ? "" : localized(params.course.title, locale),
        title: lessonTitleOf(params),
        description: route.page === "intro" ? conceptBriefOf(lesson, locale) : "",
        meta: shell.meta({
            services: lesson.stack.services.length,
            happy: lesson.happy.length,
            unhappy: lesson.unhappy.length,
            green: cases.filter(isGreenNow).length,
            assisted: assistedCountOf(cases),
            total: cases.length,
        }),
        next: next === undefined ? undefined : { label: next, page: pageAfter(route.page) ?? route.page },
        isDone: route.page === "submit" && params.isPassed,
        missing: missingOf(route.page, cases, params.labPhase, shell),
        hintNotice: hintNoticeOf(params.hints.failure, shell),
        intro: introViewOf(lesson, pages.intro.words, locale, staticsBase(), lessonTitleOf(params)),
        introLab: introLabViewOf(lesson, cases, pages.intro.words, params.loopWords.status, locale),
        loop: loopViewOf({
            lesson,
            cases,
            kind,
            selectedId: route.caseId,
            locale,
            words: params.loopWords,
            opened: params.hints.opened,
            trace: params.trace,
            opening: params.hints.opening,
            predictions: params.predictions,
            predicting: params.predict.predicting,
        }),
        loopKind: kind,
        pattern: patternViewOf(lesson, cases, pages.pattern.words, locale),
        patternLab: patternLabViewOf(lesson, cases, pages.pattern.words, pages.intro.words, params.isPassed),
        architecture: architectureViewOf(lesson, pages.architecture.words, locale),
        architectureRail: architectureRailOf(lesson, pages.architecture.words, locale),
        production:
            route.page === "submit" && params.isPassed
                ? productionViewOf(lesson, pages.production.words, locale)
                : undefined,
        audit:
            route.page === "audit"
                ? auditViewOf(lesson, pages.audit.words, shell.pages, COURSE_PAGES, locale)
                : EMPTY_AUDIT,
        auditRail: route.page === "audit" ? auditRailOf(lesson, pages.audit.words) : undefined,
        caseResult: isLoop ? caseResultOf(lesson, selected, locale) : undefined,
        faulty: faultyOf(lesson, isLoop ? selected : undefined),
        hintsOpened: hintsOpenedOf(cases),
        timeSpentMs: params.spentMs,
    }
}
