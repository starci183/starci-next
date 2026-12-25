"use client"

import { useCallback, useMemo, useRef } from "react"
import { closeToast, toastGoodNews, toastRefusal, type GoodNews, type Refusal } from "./api"

/** The teller of one act's refusals. */
export type RefusalToast = {
    readonly refuse: (refusal: Refusal) => void
    /** Closes the act's last refusal: called as a new try begins, for that answer is old. */
    readonly closeLast: () => void
}

/** The teller of refused writes, for a domain hook or, through `@/hooks/toast`, a connected block. */
export const useRefusalToast = (): RefusalToast => {
    const last = useRef<string | undefined>(undefined)
    return useMemo(
        () => ({
            refuse: (refusal) => {
                last.current = toastRefusal(refusal)
            },
            closeLast: () => {
                if (last.current !== undefined) closeToast(last.current)
                last.current = undefined
            },
        }),
        [],
    )
}

/** The teller of good news, for a domain hook. */
export const useGoodNewsToast = (): ((news: GoodNews) => void) =>
    useCallback((news: GoodNews) => toastGoodNews(news), [])
