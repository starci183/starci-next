import type { ReviewDeckResult } from "@/hooks/review"
import type { useTranslations } from "next-intl"
/** The two state chips of the list. */
export type ReviewDecksFilter = "all" | "added" | "new"

/** Why the list is empty: none added yet, or nothing matches the filters. */
export type ReviewDecksEmpty = "added" | "noMatch"

/** One deck as the list draws it. */
export type ReviewDeckRow = {
    readonly id: string
    readonly title: string
    readonly description: string
    readonly facts: string
    readonly tracks: ReadonlyArray<string>
    readonly isAdded: boolean
    readonly isPending: boolean
    readonly href: string
}

/** The same-shape list the skeleton draws while the first read runs. */
export const REVIEW_DECKS_PLACEHOLDER: ReadonlyArray<ReviewDeckRow> = [1, 2, 3, 4].map((n) => ({
    id: `placeholder-${n}`,
    title: "xxxxxxxxxxxx",
    description: "xxxxxxxxxxxxxxxxxxxxxxxx",
    facts: "xx",
    tracks: ["xxxx"],
    isAdded: false,
    isPending: false,
    href: `/${n}`,
}))

/** Why the list is empty: none added yet, or nothing matches the filters. */
export const emptyKindOf = (added: number, filter: ReviewDecksFilter, track: string): ReviewDecksEmpty =>
    filter === "added" && added === 0 && track === "all" ? "added" : "noMatch"

/** What the page says after a deck was added, or when the change failed. */
export type ReviewDecksNote = { readonly text: string; readonly title: string; readonly isFailed: boolean }

/** The deck the last change was about, as far as the note names it. */
type LastDeck = { readonly title: string }

/** The note of the last change; a removal and no change say nothing. */
export const decksNoteOf = (
    t: ReturnType<typeof useTranslations<"app.review.decks">>,
    result: ReviewDeckResult | undefined,
    last: LastDeck | undefined,
): ReviewDecksNote | null => {
    if (result?.kind === "failed") return { title: t("failed"), text: "", isFailed: true }
    if (result?.kind !== "added" || last === undefined) return null
    return {
        title: t("addedTitle", { title: last.title }),
        text: t("addedText", { count: result.count }),
        isFailed: false,
    }
}

/** How many decks a chip counts. */
export const filterCountOf = (filter: ReviewDecksFilter, total: number, added: number): number => {
    if (filter === "all") return total
    return filter === "added" ? added : total - added
}
