"use client"

import { useCallback } from "react"
import { toastGoodNews, toastRefusal, type GoodNews, type Refusal } from "./toast"

/** The teller of refused writes, for a domain hook or, through `@/hooks/toast`, a connected block. */
export const useRefusalToast = (): ((refusal: Refusal) => void) =>
    useCallback((refusal: Refusal) => toastRefusal(refusal), [])

/** The teller of good news, for a domain hook. */
export const useGoodNewsToast = (): ((news: GoodNews) => void) =>
    useCallback((news: GoodNews) => toastGoodNews(news), [])
