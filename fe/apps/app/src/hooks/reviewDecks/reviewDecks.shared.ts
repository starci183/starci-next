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

/** How many decks a chip counts. */
export const filterCountOf = (filter: ReviewDecksFilter, total: number, added: number): number => {
    if (filter === "all") return total
    return filter === "added" ? added : total - added
}
