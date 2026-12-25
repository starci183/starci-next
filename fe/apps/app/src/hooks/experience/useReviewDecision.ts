"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutateDecideExperienceSwr, useMutateRevokeExperienceSwr } from "@/hooks/swr"
import { useGoodNewsToast, useRefusalToast } from "@/modules/toast"
import { REVIEW_REFUSALS, failureCodeOf } from "./experience.shared"

/** The decision a signer is writing on one item: the note, whether a write runs and the commands. */
export interface ReviewDecision {
    readonly note: string
    /** Why the note cannot be sent as it is. */
    readonly noteProblem: string | undefined
    /** The question before a revoke is on screen. */
    readonly isRevokeAsked: boolean
    readonly isWorking: boolean
    readonly editNote: (text: string) => void
    readonly approve: () => void
    readonly giveBack: () => void
    readonly askRevoke: () => void
    readonly cancelRevoke: () => void
    /** Rejects when the revoke is refused. */
    readonly revoke: () => Promise<void>
    readonly clear: () => void
}

/** Runs one review write: whether it runs, and a toast for what became of it. */
const useReviewWrite = (reload: () => Promise<unknown>, onDone: () => void) => {
    const t = useTranslations("app.experience.queue")
    const { refuse, closeLast } = useRefusalToast()
    const tell = useGoodNewsToast()
    const [isWorking, setIsWorking] = useState(false)
    /** Says a refused write by its code. */
    const refused = (code: string): void => {
        refuse({ title: t(`refusal.${REVIEW_REFUSALS.has(code) ? code : "other"}`) })
    }
    /** True when the write was accepted. */
    const run = async (write: () => Promise<string | null>, done: string): Promise<boolean> => {
        closeLast()
        setIsWorking(true)
        let isDone = false
        try {
            const refusal = await write()
            if (refusal === null) {
                isDone = true
                tell({ title: done })
                onDone()
            } else refused(refusal)
            await reload()
        } catch (error: unknown) {
            refused(failureCodeOf(error))
        } finally {
            setIsWorking(false)
        }
        return isDone
    }
    return { isWorking, run }
}

/**
 * Holds the signer's note and runs Verify, Return with a note and Revoke on the item `itemId` names, then reloads the reads.
 * Return and Revoke need a note: without one the note's field says so and nothing is sent; Revoke also asks before it writes.
 * A refusal is worded from its stable code (the per-item refusal of a batch, or the code of a failed door), never its status.
 */
export const useReviewDecision = (itemId: string | undefined, reload: () => Promise<unknown>): ReviewDecision => {
    const t = useTranslations("app.experience.queue")
    const decide = useMutateDecideExperienceSwr()
    const revokeWrite = useMutateRevokeExperienceSwr()
    const [note, setNote] = useState("")
    const [noteProblem, setNoteProblem] = useState<string>()
    const [isRevokeAsked, setIsRevokeAsked] = useState(false)
    const { isWorking, run } = useReviewWrite(reload, () => setNote(""))
    /** Whether the note says something; when it does not, its field says what is missing. */
    const hasNote = (problem: string): boolean => {
        const isWritten = note.trim() !== ""
        setNoteProblem(isWritten ? undefined : problem)
        return isWritten
    }
    const verdict = (kind: "approve" | "return"): void => {
        if (itemId === undefined) return
        const done = kind === "approve" ? t("approved") : t("returned")
        const decisions = [{ itemId, verdict: kind, note: note.trim() === "" ? null : note }]
        void run(async () => (await decide.trigger({ decisions }))[0]?.refusal ?? null, done)
    }
    return {
        note,
        noteProblem,
        isRevokeAsked,
        isWorking,
        editNote: (text) => {
            setNote(text)
            setNoteProblem(undefined)
        },
        approve: () => {
            setNoteProblem(undefined)
            verdict("approve")
        },
        giveBack: () => {
            if (hasNote(t("refusal.CAREER_REVIEW_NOTE_REQUIRED"))) verdict("return")
        },
        askRevoke: () => setIsRevokeAsked(hasNote(t("revokeNoteRequired"))),
        cancelRevoke: () => setIsRevokeAsked(false),
        revoke: async () => {
            if (itemId === undefined) {
                setIsRevokeAsked(false)
                return
            }
            const isDone = await run(async () => {
                await revokeWrite.trigger({ itemId, reason: note })
                return null
            }, t("revoked"))
            // A refused revoke keeps the question on screen.
            if (!isDone) throw new Error("revoke refused")
            setIsRevokeAsked(false)
        },
        clear: () => {
            setNoteProblem(undefined)
            setIsRevokeAsked(false)
        },
    }
}
