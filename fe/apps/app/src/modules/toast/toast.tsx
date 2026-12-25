"use client"

import { toastQueue } from "@starci/grammar/common"
import { refusalOptionsOf } from "./api"

/** The one way on a refused write may offer. */
export type RefusalAction = { readonly label: string; readonly onAction: () => void }

/** A refused write in words: what happened, what to know, and at most one way on. */
export type Refusal = {
    readonly title: string
    readonly description?: string | undefined
    /** A throttled call is a warning; everything else refused is negative. */
    readonly tone?: "negative" | "cautionary"
    readonly action?: RefusalAction
}

/** Tells a refused write that names no field, over the Grammar's queue: it stays until the reader closes it. */
export const toastRefusal = (refusal: Refusal): void => {
    toastQueue.add(refusalOptionsOf(refusal))
}

/** Good news of an act that just ended and that no part of the page says. */
export type GoodNews = {
    readonly title: string
    readonly description?: string | undefined
}

/** Tells good news over the Grammar's queue. */
export const toastGoodNews = (news: GoodNews): void => {
    const { title, description } = news
    toastQueue.add({ title, tone: "affirmative", ...(description === undefined ? {} : { description }) })
}
