"use client"

import { useTranslations } from "next-intl"
import { useCallback, useRef, useState } from "react"
import { navigation } from "@starci-next/i18n/navigation"
import { useMutateOpenCourseHintSwr, useMutateOpenCourseSolutionSwr } from "@/hooks/swr"
import { isForbidden } from "@/modules/failure"
import { useRefusalToast } from "@/modules/toast"
import { hintKeyOf, type OpenedHints, type OpeningHint } from "@/modules/course-lesson"
import { APP_ROUTES } from "@/modules/routes"

/** The hints of the unhappy cases: the texts opened on this page and the level being opened. A refused open answers with a toast. */
export type CourseHints = {
    readonly opened: OpenedHints
    readonly opening: OpeningHint
    /** Opens one level of a case's ladder; the back end opens one level at a time and keeps the count. */
    readonly open: (caseId: string, level: number) => void
    /**
     * Records that the learner expanded a case's "Stuck? View solution" the first time, so the server reveals its fix (owner 2026-11-28);
     * the page then reads the cases again, and the new mark reads the before-and-after block again. Once per case per page.
     */
    readonly openSolution: (caseId: string) => void
}

/** What the hints need from the page: the lesson, the learner's language and what to read again once a hint opened. */
type CourseHintsParams = {
    readonly lessonId: string
    readonly locale: string
    readonly onOpened: () => void
}

/**
 * Opens the hints of a case through `openCourseHint`, one level at a time. The text comes back with the answer and stays on screen; the
 * page reads the lesson and the cases again, so the count the back end recorded is the one shown.
 */
export const useCourseHints = (params: CourseHintsParams): CourseHints => {
    const { lessonId, locale, onOpened } = params
    const opener = useMutateOpenCourseHintSwr()
    const { trigger } = opener
    const [opened, setOpened] = useState<OpenedHints>({})
    const [opening, setOpening] = useState<OpeningHint>(undefined)
    const t = useTranslations("app.courseLesson.hintFailure")
    const router = navigation.useRouter()
    const { refuse: toastRefusal, closeLast } = useRefusalToast()
    // A refused open is about no field: it is said once, as a toast; a plan that lacks hints carries the way to the plans.
    const refuse = useCallback(
        (error: unknown): void => {
            if (!isForbidden(error)) {
                toastRefusal({ title: t("otherTitle"), description: t("otherText") })
                return
            }
            toastRefusal({
                title: t("premiumTitle"),
                description: t("premiumText"),
                action: { label: t("premiumAction"), onAction: () => router.push(APP_ROUTES.premium) },
            })
        },
        [t, router, toastRefusal],
    )
    const open = useCallback(
        (caseId: string, level: number): void => {
            closeLast()
            setOpening({ caseId, level })
            trigger({ lessonId, caseId, level, locale })
                .then((hint) => {
                    setOpened((before) => ({ ...before, [hintKeyOf(hint.caseId, hint.level)]: hint.text }))
                    onOpened()
                })
                .catch(refuse)
                .finally(() => setOpening(undefined))
        },
        [trigger, lessonId, locale, onOpened, refuse, closeLast],
    )
    const { trigger: triggerSolution } = useMutateOpenCourseSolutionSwr()
    // The cases asked on this page: a second expand of the same disclosure sends nothing (the back end is idempotent anyway).
    const solutionsAsked = useRef<Set<string>>(new Set())
    const openSolution = useCallback(
        (caseId: string): void => {
            if (solutionsAsked.current.has(caseId)) return
            solutionsAsked.current.add(caseId)
            closeLast()
            triggerSolution({ lessonId, caseId })
                .then(() => onOpened())
                .catch((error: unknown) => {
                    solutionsAsked.current.delete(caseId)
                    refuse(error)
                })
        },
        [triggerSolution, lessonId, onOpened, refuse, closeLast],
    )
    return { opened, opening, open, openSolution }
}
