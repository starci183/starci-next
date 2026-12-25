"use client"

import { useLocale } from "next-intl"
import { navigation } from "@starci-next/i18n/navigation"
import { useSession } from "@/hooks/auth"
import { slotOfSwr, useSlotLabels } from "@/hooks/slot"
import { useQueryCourseCaseTraceSwr } from "@/hooks/swr"
import { useDocumentTitle } from "@/hooks/title"
import { lessonAuditEnabled } from "@/modules/config"
import {
    assistedCountOf,
    casesOf,
    coursePagesOf,
    greenCountOf,
    loopOf,
    pageOf,
    selectedCaseOf,
    type CoursePage,
} from "@/modules/course-lesson"
import { APP_ROUTES, courseLessonPath, signInRedirectHref } from "@/modules/routes"
import { PLACEHOLDER_VIEW, viewOf, type CourseLessonRoute, type CourseLessonScreen } from "./courseLesson.shared"
import { useCourseHints } from "./useCourseHints"
import { useCourseLessonReads } from "./useCourseLessonReads"
import { useCourseLoopLabels } from "./useCourseLoopLabels"
import { useCoursePredict } from "./useCoursePredictions"
import { useCoursePageLabels } from "./useCoursePageLabels"
import { useCourseShellLabels } from "./useCourseShellLabels"
import { useCourseSpent } from "./useCourseSpent"

type LessonLabelsInput = {
    readonly shell: ReturnType<typeof useCourseShellLabels>
    readonly pages: ReturnType<typeof useCoursePageLabels>
    readonly loops: ReturnType<typeof useCourseLoopLabels>
    readonly cases: ReturnType<typeof casesOf>
    readonly kind: "happy" | "unhappy"
    readonly withAudit: boolean
    readonly isGuest: boolean
}

const lessonScreenLabelsOf = (input: LessonLabelsInput): CourseLessonScreen["props"]["labels"] => {
    const { shell, pages, loops, cases, kind, withAudit, isGuest } = input
    return {
        breadcrumbs: shell.breadcrumbs,
        essentials: shell.essentials,
        tabsLabel: shell.tabsLabel,
        pages: shell.pages,
        pageTabs: coursePagesOf(withAudit).map((id) => ({ id, label: shell.pages[id] })),
        upgrade: shell.upgrade,
        signIn: shell.signIn,
        forbidden: isGuest ? shell.forbiddenGuest : shell.forbiddenPremium,
        nextLesson: shell.nextLesson,
        intro: pages.intro.labels,
        pattern: pages.pattern.labels,
        architecture: pages.architecture.labels,
        production: pages.production.labels,
        audit: pages.audit.labels,
        loop: loops.labelsOf(kind, greenCountOf(cases, kind), loopOf(cases, kind).length, assistedCountOf(cases, kind)),
    }
}

/** The fixed ways out of a lesson page: the catalogue, another page of the lesson, the plans. */
const lessonHrefsOf = (route: CourseLessonRoute) => ({
    catalogHref: APP_ROUTES.essentials,
    pageHref: (target: CoursePage) => courseLessonPath(route.courseId, route.lessonId, target),
    plansHref: APP_ROUTES.premium,
})

/** What the handlers of a lesson page call. */
type LessonHandlersInput = {
    readonly route: CourseLessonRoute
    readonly page: CoursePage
    readonly router: ReturnType<typeof navigation.useRouter>
    readonly reads: ReturnType<typeof useCourseLessonReads>
    readonly hints: ReturnType<typeof useCourseHints>
    readonly predict: ReturnType<typeof useCoursePredict>
}

/** The actions of the lesson page: reading again, moving inside the lesson and to the plans, the hints and the prediction. */
const lessonHandlersOf = (input: LessonHandlersInput): CourseLessonScreen["on"] => {
    const { route, page, router, reads, hints, predict } = input
    return {
        retry: reads.refresh,
        openPage: (target, caseId) => router.push(courseLessonPath(route.courseId, route.lessonId, target, caseId)),
        selectCase: (caseId) => router.replace(courseLessonPath(route.courseId, route.lessonId, page, caseId)),
        openHint: hints.open,
        openSolution: hints.openSolution,
        predict: predict.choose,
        openPlans: () => router.push(APP_ROUTES.premium),
    }
}

/**
 * The course lesson page as the learner meets it: the record of the lesson and where they stand in every case (read again every few
 * seconds on a loop, while the relay uploads their runs), the lab of their machine for the one setup fact later pages need, the hints
 * they open and the time they spend. It resolves the words once and hands the view to the block.
 */
export const useCourseLessonScreen = (route: CourseLessonRoute): CourseLessonScreen => {
    const locale = useLocale()
    const router = navigation.useRouter()
    const session = useSession()
    const withAudit = lessonAuditEnabled()
    const page = pageOf(route.page, withAudit)
    const kind = page === "happy" ? "happy" : "unhappy"
    const reads = useCourseLessonReads(
        route.courseId,
        route.lessonId,
        locale,
        page === "happy" || page === "unhappy",
        page === "audit",
    )
    const hints = useCourseHints({ lessonId: route.lessonId, locale, onOpened: reads.refresh })
    const predict = useCoursePredict({ lessonId: route.lessonId, onStored: reads.refreshPredictions })
    const spentMs = useCourseSpent(route.lessonId)
    const shell = useCourseShellLabels()
    const loops = useCourseLoopLabels()
    const pages = useCoursePageLabels()
    const slotLabelsOf = useSlotLabels()
    const { lesson } = reads
    const cases = lesson === undefined ? [] : casesOf(lesson, reads.marks)
    const selected = selectedCaseOf(loopOf(cases, kind), route.caseId, reads.marks?.currentCaseId)
    const lastRun = selected?.mark?.lastRun
    const isRedOnLoop =
        (page === "happy" || page === "unhappy") && (selected?.state === "red" || selected?.state === "error")
    const trace = useQueryCourseCaseTraceSwr(
        route.lessonId,
        selected?.id ?? "",
        lastRun?.ranAt ?? "",
        session.status === "signed-in" && isRedOnLoop && lastRun !== undefined && lastRun !== null,
    )
    const isReady = lesson !== undefined && reads.marks !== undefined
    const view = isReady
        ? viewOf({
              route: { lessonId: route.lessonId, page, caseId: selected?.id },
              lesson,
              course: reads.course,
              cases,
              locale,
              labPhase: reads.labPhase,
              isPassed: reads.isPassed,
              hints,
              predict,
              predictions: reads.predictions ?? [],
              spentMs,
              shell,
              loopWords: loops.words,
              pages,
              trace: trace.data,
          })
        : undefined
    useDocumentTitle(view?.title)
    const isGuest = session.status === "signed-out"
    const slot = isGuest
        ? { isForbidden: true as const }
        : slotOfSwr({
              data: view,
              error: reads.error,
              isLoading: reads.isLoading || session.status === "unknown",
              isValidating: reads.isValidating,
          })
    return {
        props: {
            slot,
            placeholder: PLACEHOLDER_VIEW,
            slotLabels: slotLabelsOf(pages.intro.labels.empty),
            errorText: shell.errorText,
            labels: lessonScreenLabelsOf({ shell, pages, loops, cases, kind, withAudit, isGuest }),
            ...lessonHrefsOf(route),
            isGuest,
            signInHref: signInRedirectHref(
                APP_ROUTES.signIn,
                courseLessonPath(route.courseId, route.lessonId, page, selected?.id),
            ),
        },
        on: lessonHandlersOf({ route, page, router, reads, hints, predict }),
    }
}
