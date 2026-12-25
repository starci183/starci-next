import { toastQueue } from "@starci/grammar/common"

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

/** Tells a refused write that names no field, over the Grammar's queue: negative unless the refusal says otherwise, with only the parts it has. It stays until the reader closes it; the answer is its id. */
export const toastRefusal = (refusal: Refusal): string => {
    const { title, description, tone = "negative", action } = refusal
    return toastQueue.add({
        title,
        tone,
        ...(description === undefined ? {} : { description }),
        ...(action === undefined ? {} : { action }),
    })
}

/** Closes one toast by its id. */
export const closeToast = (id: string): void => toastQueue.dismiss(id)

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
