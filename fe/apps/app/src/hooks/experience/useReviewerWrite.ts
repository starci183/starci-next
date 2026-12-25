"use client"

import type { ReviewerAdminOutcome } from "@starci-next/ui"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { useRefusalToast } from "@/modules/toast"
import { failureCodeOf } from "./experience.shared"

/** The refusal codes the reviewer forms word; any other refusal reads as a failed save. */
const ADMIN_REFUSALS: ReadonlySet<string> = new Set([
    "CAREER_REVIEWER_NOT_FOUND",
    "CAREER_REVIEW_FORBIDDEN",
    "CAREER_SELF_REVIEW",
    "CAREER_STATE_CONFLICT",
])

/** One reviewer write in flight: whether it runs, what the last accepted one did, and the runner. */
export interface ReviewerWrite {
    readonly isWorking: boolean
    readonly outcome: ReviewerAdminOutcome | undefined
    /** True when the write was accepted. */
    readonly run: (write: () => Promise<unknown>, done: string) => Promise<boolean>
    /** Forgets the last outcome, so a form opens clean. */
    readonly clear: () => void
}

/** Runs one reviewer write at a time, reloads the reads after it, and tells a refusal, worded from its stable code, in a toast. */
export const useReviewerWrite = (reload: () => Promise<unknown>): ReviewerWrite => {
    const t = useTranslations("app.experience.queue")
    const [isWorking, setIsWorking] = useState(false)
    const refuse = useRefusalToast()
    const [outcome, setOutcome] = useState<ReviewerAdminOutcome>()
    const run = async (write: () => Promise<unknown>, done: string): Promise<boolean> => {
        setIsWorking(true)
        try {
            await write()
            setOutcome({ text: done, tone: "affirmative" })
            await reload()
            return true
        } catch (error: unknown) {
            const code = failureCodeOf(error)
            setOutcome(undefined)
            refuse({ title: t(`refusal.${ADMIN_REFUSALS.has(code) ? code : "other"}`) })
            return false
        } finally {
            setIsWorking(false)
        }
    }
    return { isWorking, outcome, run, clear: () => setOutcome(undefined) }
}
