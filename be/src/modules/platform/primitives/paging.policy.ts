/** One page of rows and how to go on after it. */
export interface PagedRead<TItem> {
    /** Sorts before every key: where the first page starts. */
    readonly first: string
    /** How many rows a full page holds; a shorter one is the last. */
    readonly size: number
    /** Reads, and handles, the page after a key, in key order. */
    readonly read: (after: string) => Promise<ReadonlyArray<TItem>>
    /** The key of a row. */
    readonly keyOf: (item: TItem) => string
}

/** Goes through every page of a keyed table, one after another, and answers how many rows it saw. */
export const eachPage = async <TItem>(paged: PagedRead<TItem>): Promise<number> => {
    const page = await paged.read(paged.first)
    const last = page.at(-1)
    if (last === undefined || page.length < paged.size) return page.length
    return page.length + (await eachPage({ ...paged, first: paged.keyOf(last) }))
}
