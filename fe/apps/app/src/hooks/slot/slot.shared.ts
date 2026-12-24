import { isForbidden } from "@/modules/failure"
import { readFailureOf } from "@starci/next-data"
import type { DataSlot, SlotRead } from "@/modules/types"

/** A slot whose data has not arrived: the same tree draws as a skeleton. */
export const loadingSlot = <T>(): DataSlot<T> => ({ isLoading: true })

/** Keeps an empty collection explicit while a refresh stays beside settled content. */
const slotOfItems = <T>(items: T, isValidating: boolean | undefined): DataSlot<T> => {
    const validation = isValidating === undefined ? {} : { isValidating }
    return Array.isArray(items) && items.length === 0 ? { isEmpty: true, ...validation } : { items, ...validation }
}

/** Carries a slot's status over to what is made of its items, so a block words its data without touching the status. */
export const mapSlot = <T, U>(slot: DataSlot<T>, map: (items: T) => U): DataSlot<U> => {
    if ("items" in slot) return slotOfItems(map(slot.items), slot.isValidating)
    return slot
}

/**
 * A list slot where an empty list is a settled list of no rows, not the notice of an empty slot: the block draws its own empty state
 * inside the list's card, under the card's title, so the heading and what the learner does next stay on screen.
 */
export const settledListSlot = <T>(slot: DataSlot<ReadonlyArray<T>>): DataSlot<ReadonlyArray<T>> =>
    "isEmpty" in slot
        ? { items: [], ...(slot.isValidating === undefined ? {} : { isValidating: slot.isValidating }) }
        : slot

/** A failed read: forbidden when the stable code or kind says the reader may not see it (Premium required), an error otherwise. */
const failedSlot = <T>(error: unknown): DataSlot<T> => {
    if (isForbidden(error)) return { isForbidden: true }
    const reason = readFailureOf(error)
    return reason === "forbidden" ? { isForbidden: true } : { isError: true, reason }
}

/**
 * Folds the state of one SWR read into a slot: the items once they arrived, a failure when the read failed, loading only while a
 * read is really in flight, else empty. A read that does not fetch is therefore empty, never an endless skeleton.
 */
export const slotOfSwr = <T>(read: SlotRead<T>): DataSlot<T> => {
    if (read.data !== undefined) return slotOfItems(read.data, read.isValidating)
    if (read.error !== undefined) return failedSlot(read.error)
    return read.isLoading ? loadingSlot() : { isEmpty: true }
}
