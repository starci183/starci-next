"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useGoodNewsToast, useRefusalToast } from "@/modules/toast"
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
    /** True when the write was accepted. */
    readonly run: (write: () => Promise<unknown>, done: string) => Promise<boolean>
}

/** Runs one reviewer write at a time, reloads the reads after it, and tells a refusal, worded from its stable code, in a toast. */
export const useReviewerWrite = (reload: () => Promise<unknown>): ReviewerWrite => {
    const t = useTranslations("app.experience.queue")
    const [isWorking, setIsWorking] = useState(false)
    const { refuse, closeLast } = useRefusalToast()
    const tell = useGoodNewsToast()
    const run = async (write: () => Promise<unknown>, done: string): Promise<boolean> => {
        closeLast()
        setIsWorking(true)
        try {
            await write()
            tell({ title: done })
            await reload()
            return true
        } catch (error: unknown) {
            const code = failureCodeOf(error)
            refuse({ title: t(`refusal.${ADMIN_REFUSALS.has(code) ? code : "adminOther"}`) })
            return false
        } finally {
            setIsWorking(false)
        }
    }
    return { isWorking, run }
}
