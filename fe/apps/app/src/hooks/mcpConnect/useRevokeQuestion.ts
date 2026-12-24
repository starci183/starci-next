"use client"

import { useState } from "react"
import type { ConnectAiToken } from "@/modules/types"

/** The question before a token is revoked: which token it names, and its two answers. */
export type RevokeQuestion = {
    /** The name of the token asked about, kept while the dialog closes; empty before the first question. */
    readonly name: string
    readonly isOpen: boolean
    readonly ask: (token: ConnectAiToken | undefined) => void
    readonly confirm: () => void
    readonly close: () => void
}

/** Asks before a token is revoked: revoking stops the tool that uses it and cannot be taken back. */
export const useRevokeQuestion = (revoke: (id: string) => void): RevokeQuestion => {
    const [token, setToken] = useState<ConnectAiToken | undefined>(undefined)
    const [isOpen, setIsOpen] = useState(false)
    return {
        name: token?.name ?? "",
        isOpen,
        ask: (next) => {
            setToken(next)
            setIsOpen(next !== undefined)
        },
        confirm: () => {
            setIsOpen(false)
            if (token !== undefined) revoke(token.id)
        },
        close: () => setIsOpen(false),
    }
}
