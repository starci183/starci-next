import type { PurchaseEventEntity } from "./persistence/entities/purchase-event.entity"

/** A provider notice the ledger recorded without applying it. */
export type RecordedNotice = Pick<PurchaseEventEntity, "kind" | "reason" | "providerRef" | "purchaseId">

/** What the recorded notices say about the payment a new notice names, and about the voids of its order. */
export interface NoticeHistory {
    /** A void of this very payment is on record. */
    readonly voided: boolean
    /** A payment notice of this very payment is on record as refused, so it never granted anything. */
    readonly refusedBefore: boolean
    /** The purchase this payment is held on because of such a void; null when it is not held or was voided itself. */
    readonly heldOn: string | null
    /** The order carries a void of some other payment that no payment notice has explained. */
    readonly unexplainedVoid: boolean
}

/** Reads the notices recorded for one order and one payment reference; the order they arrived in does not matter. */
export const noticeHistoryOf = (notices: ReadonlyArray<RecordedNotice>, providerRef: string): NoticeHistory => {
    const refused = new Set(
        notices.filter((notice) => notice.kind === "confirmation-refused").map((notice) => notice.providerRef),
    )
    const voids = notices.filter((notice) => notice.kind === "payment-voided")
    const voided = voids.some((notice) => notice.providerRef === providerRef)
    const hold = notices.find(
        (notice) =>
            notice.kind === "confirmation-refused" &&
            notice.reason === "void-unmatched" &&
            notice.providerRef === providerRef,
    )
    return {
        voided,
        heldOn: voided ? null : (hold?.purchaseId ?? null),
        refusedBefore: refused.has(providerRef),
        unexplainedVoid: voids.some(
            (notice) =>
                notice.reason === "void-unmatched" &&
                notice.providerRef !== providerRef &&
                !refused.has(notice.providerRef),
        ),
    }
}
