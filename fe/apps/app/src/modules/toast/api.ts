import type { Refusal, RefusalAction } from "./toast"

/** What the toast region is given for a refused write. */
export type RefusalOptions = {
    readonly title: string
    readonly tone: "negative" | "cautionary"
    readonly description?: string
    readonly action?: RefusalAction
}

/** What the toast region takes for a refused write: negative unless the refusal says otherwise, with only the parts it has. */
export const refusalOptionsOf = (refusal: Refusal): RefusalOptions => {
    const { title, description, tone = "negative", action } = refusal
    return {
        title,
        tone,
        ...(description === undefined ? {} : { description }),
        ...(action === undefined ? {} : { action }),
    }
}
