"use client"

import { useEffect, useState } from "react"
import { keepSpentMs, spentMsOf } from "@/modules/course-lesson"

/** Minimum elapsed interval between active-interaction flushes. */
const FLUSH_MIN_MS = 15_000

/**
 * The milliseconds the learner spent on a lesson across visits: counted while the page is visible,
 * persisted on learner activity (at most every fifteen seconds), tab hide, page hide, and unmount.
 */
export const useCourseSpent = (lessonId: string): number => {
    const [spent, setSpent] = useState(() => spentMsOf(lessonId))
    useEffect(() => {
        let total = spentMsOf(lessonId)
        let last = performance.now()
        const flush = (force: boolean): void => {
            const now = performance.now()
            const elapsed = now - last
            if (!force && elapsed < FLUSH_MIN_MS) return
            if (document.visibilityState === "visible") total += Math.round(elapsed)
            last = now
            keepSpentMs(lessonId, total)
            setSpent(total)
        }
        const onActivity = (): void => flush(false)
        const onHide = (): void => flush(true)
        const onVisibility = (): void => {
            if (document.visibilityState === "hidden") flush(true)
            else last = performance.now()
        }
        document.addEventListener("visibilitychange", onVisibility)
        window.addEventListener("pagehide", onHide)
        window.addEventListener("pointerdown", onActivity, { passive: true })
        window.addEventListener("keydown", onActivity, { passive: true })
        return () => {
            document.removeEventListener("visibilitychange", onVisibility)
            window.removeEventListener("pagehide", onHide)
            window.removeEventListener("pointerdown", onActivity)
            window.removeEventListener("keydown", onActivity)
            flush(true)
        }
    }, [lessonId])
    return spent
}
