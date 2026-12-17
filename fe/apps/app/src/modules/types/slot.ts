import type { DataSlot } from "@starci-next/ui"

type SlotFrameLoading = { readonly isLoading: boolean }

type SlotFrameHeaderInput<T, H> = {
    readonly header: (data: T, isLoading: boolean) => H
    readonly headerFallback: H
}

type SlotFrameHeaderResult<H> = {
    readonly isLoading: boolean
    readonly header: H
}

type SlotFrameAsideInput<T, A> = {
    readonly aside: (data: T, isLoading: boolean) => A
    readonly asideFallback: A
}

type SlotFrameAsideResult<A> = {
    readonly isLoading: boolean
    readonly aside: A
}

type SlotFrameFullInput<T, H, A> = {
    readonly header: (data: T, isLoading: boolean) => H
    readonly headerFallback: H
    readonly aside: (data: T, isLoading: boolean) => A
    readonly asideFallback: A
}

type SlotFrameFullResult<H, A> = {
    readonly isLoading: boolean
    readonly header: H
    readonly aside: A
}

type SlotFrameOptionalAsideInput<T, H, A> = {
    readonly header: (data: T, isLoading: boolean) => H
    readonly headerFallback: H
    readonly aside: (data: T, isLoading: boolean) => A
}

type SlotFrameOptionalAsideResult<H, A> = {
    readonly isLoading: boolean
    readonly header: H
    readonly aside: A | undefined
}

type SlotFrameAnyInput<T, H, A> = {
    readonly header?: (data: T, isLoading: boolean) => H
    readonly headerFallback?: H
    readonly aside?: (data: T, isLoading: boolean) => A
    readonly asideFallback?: A
}

type SlotFrameAnyResult<H, A> = {
    readonly isLoading: boolean
    readonly header: H | undefined
    readonly aside: A | undefined
}

const slotDataOf = <T>(slot: DataSlot<T>, placeholder: T): T | undefined => {
    if ("isLoading" in slot) return placeholder
    if ("items" in slot) return slot.items
    return undefined
}

export function slotFrameOf<T>(slot: DataSlot<T>, placeholder: T): SlotFrameLoading
export function slotFrameOf<T, H>(
    slot: DataSlot<T>,
    placeholder: T,
    options: SlotFrameHeaderInput<T, H>,
): SlotFrameHeaderResult<H>
export function slotFrameOf<T, A>(
    slot: DataSlot<T>,
    placeholder: T,
    options: SlotFrameAsideInput<T, A>,
): SlotFrameAsideResult<A>
export function slotFrameOf<T, H, A>(
    slot: DataSlot<T>,
    placeholder: T,
    options: SlotFrameFullInput<T, H, A>,
): SlotFrameFullResult<H, A>
export function slotFrameOf<T, H, A>(
    slot: DataSlot<T>,
    placeholder: T,
    options: SlotFrameOptionalAsideInput<T, H, A>,
): SlotFrameOptionalAsideResult<H, A>
/** Extracts the loading flag and resolved header/aside from a DataSlot so a block can return `<Page>` as its direct root. */
export function slotFrameOf<T, H = undefined, A = undefined>(
    slot: DataSlot<T>,
    placeholder: T,
    options?: SlotFrameAnyInput<T, H, A>,
): SlotFrameAnyResult<H, A> {
    const isLoading = "isLoading" in slot
    const data = slotDataOf(slot, placeholder)
    const header =
        data === undefined || options?.header === undefined ? options?.headerFallback : options.header(data, isLoading)
    const aside =
        data === undefined || options?.aside === undefined ? options?.asideFallback : options.aside(data, isLoading)
    return { isLoading, header, aside }
}
