"use client"

import { useState } from "react"
import type { PracticeDraft } from "./usePracticeDraft"

/** The way back to the starter code: the question while there is something to lose, and its two answers. */
export type StarterReset = {
    readonly isOpen: boolean
    readonly ask: () => void
    readonly confirm: () => void
    readonly cancel: () => void
}

/** Puts the starter code back, asking first only when the learner has changed it: their code and its saved draft are lost. */
export const useStarterReset = (draft: Pick<PracticeDraft, "isChanged" | "reset">): StarterReset => {
    const [isOpen, setIsOpen] = useState(false)
    return {
        isOpen,
        ask: () => {
            if (draft.isChanged) setIsOpen(true)
            else draft.reset()
        },
        confirm: () => {
            setIsOpen(false)
            draft.reset()
        },
        cancel: () => setIsOpen(false),
    }
}
