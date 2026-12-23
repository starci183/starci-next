"use client"

import { useState } from "react"
import { useMutatePracticeSolutionSwr } from "@/hooks/swr"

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
    readonly confirm: () => void
    readonly cancel: () => void
}

/** Opens the sample solution of a problem, asking first while it is not Accepted. */
export const useSolutionReveal = (input: SolutionRevealInput): SolutionReveal => {
    const { trigger, isMutating: isPending } = useMutatePracticeSolutionSwr()
    const [solution, setSolution] = useState<string | null>(null)
    const [isCounted, setIsCounted] = useState(true)
    const [isFailed, setIsFailed] = useState(false)
    const [isConfirmOpen, setIsConfirmOpen] = useState(false)
    const reveal = async (): Promise<void> => {
        setIsFailed(false)
        setIsConfirmOpen(false)
        try {
            const revealed = await trigger({ slug: input.slug, locale: input.locale })
            setSolution(revealed.solution)
            setIsCounted(revealed.countedForExperience)
            input.show()
        } catch {
            setIsFailed(true)
        }
    }
    return {
        solution,
        isCounted,
        isPending,
        isFailed,
        isConfirmOpen,
        open: () => {
            input.show()
            if (solution !== null || input.isRevealed) return
            if (input.isOpenWithoutAsking) void reveal()
            else setIsConfirmOpen(true)
        },
        confirm: () => void reveal(),
        cancel: () => setIsConfirmOpen(false),
    }
}
