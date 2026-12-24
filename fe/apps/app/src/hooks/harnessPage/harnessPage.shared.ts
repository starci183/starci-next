import { AgentsGlyph, type DataSlot, type SlotLabels } from "@starci-next/ui"
import type { HarnessPageEmpty, HarnessPageFailure, HarnessPageNotices, HarnessWayBack } from "@/modules/types"

/** Retry with the way back beside it, or the way back alone when the thing is gone and asking again gives the same answer. */
export const pageFailureOf = (
    slot: DataSlot<unknown>,
    labels: SlotLabels,
    retry: () => void,
    back: HarnessWayBack,
): HarnessPageFailure | undefined => {
    if (!("isError" in slot)) return undefined
    const { reason } = slot
    const words = {
        message: labels.error,
        ...(labels.errorDescription === undefined ? {} : { description: labels.errorDescription }),
    }
    return reason === "missing"
        ? { ...words, reason, actionLabel: back.label, actionHref: back.href }
        : {
              ...words,
              ...(reason === undefined ? {} : { reason }),
              actionLabel: labels.retry,
              onAction: retry,
              secondary: back,
          }
}

/** The words of an empty list: that it holds nothing, and why. */
type HarnessEmptyWords = { readonly message: string; readonly description: string }

/** The mark of the menu, the words and the way back. */
export const pageEmptyOf = (empty: HarnessEmptyWords, back: HarnessWayBack): HarnessPageEmpty => ({
    media: { icon: AgentsGlyph },
    ...empty,
    actionLabel: back.label,
    actionHref: back.href,
})

/** What a harness list says in place of itself: the failed read, or that it holds nothing while nothing narrows it. */
export const pageNoticesOf = (
    slot: DataSlot<ReadonlyArray<unknown>>,
    labels: SlotLabels,
    emptyText: string,
    retry: () => void,
    back: HarnessWayBack,
    isNarrowed: boolean,
): HarnessPageNotices => ({
    pageNotice: pageFailureOf(slot, labels, retry, back),
    pageEmpty:
        "items" in slot && slot.items.length === 0 && !isNarrowed
            ? pageEmptyOf({ message: labels.empty, description: emptyText }, back)
            : undefined,
})
