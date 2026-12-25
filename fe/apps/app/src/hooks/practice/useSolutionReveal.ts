"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useMutatePracticeSolutionSwr } from "@/hooks/swr"
import { useRefusalToast } from "@/modules/toast"

/** What the reveal of a sample solution needs: the problem, whether it may open unasked and how to bring its tab up. */
type SolutionRevealInput = {
    readonly slug: string
    readonly locale: string
    /** An Accepted problem loses nothing by reading the solution, so it opens without the question. */
    readonly isOpenWithoutAsking: boolean
    /** The read already carries the solution as opened before. */
    readonly isRevealed: boolean
    readonly show: () => void
}

/** The sample solution of one problem: the question before it counts as seen, the reveal and what it answered. */
export type SolutionReveal = {
    readonly solution: string | null
    readonly isCounted: boolean
    readonly isPending: boolean
    readonly isFailed: boolean
    readonly isConfirmOpen: boolean
    readonly open: () => void
    /** Rejects when the solution does not open, so the question stays. */
    readonly confirm: () => Promise<void>
    readonly cancel: () => void
}

/** Opens the sample solution of a problem, asking first while it is not Accepted. */
export const useSolutionReveal = (input: SolutionRevealInput): SolutionReveal => {
    const t = useTranslations("app.practice.solve")
    const { refuse, closeLast } = useRefusalToast()
    const { trigger, isMutating: isPending } = useMutatePracticeSolutionSwr()
    const [solution, setSolution] = useState<string | null>(null)
    const [isCounted, setIsCounted] = useState(true)
    const [isFailed, setIsFailed] = useState(false)
    const [isConfirmOpen, setIsConfirmOpen] = useState(false)
    const reveal = async (): Promise<void> => {
        setIsFailed(false)
        closeLast()
        const revealed = await trigger({ slug: input.slug, locale: input.locale })
        setSolution(revealed.solution)
        setIsCounted(revealed.countedForExperience)
        input.show()
    }
    return {
        solution,
        isCounted,
        isPending,
        isFailed,
        isConfirmOpen,
        open: () => {
            input.show()
            if (solution !== null) return
            // Already counted as seen, or nothing left to lose: read it without asking.
            if (input.isRevealed || input.isOpenWithoutAsking) void reveal().catch(() => setIsFailed(true))
            else setIsConfirmOpen(true)
        },
        confirm: async () => {
            try {
                await reveal()
            } catch (error: unknown) {
                refuse({ title: t("solutionFailed") })
                throw error
            }
            setIsConfirmOpen(false)
        },
        cancel: () => setIsConfirmOpen(false),
    }
}
