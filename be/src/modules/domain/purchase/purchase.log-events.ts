/** Events the purchase capability records; fields are the rail, the order code and the provider's reference, never a payer. */
export enum PurchaseLogEvent {
    /** Money went back for a payment this ledger cannot name; no Premium changed, and an operator must find out which payment it was. */
    VoidUnmatched = "purchase.void_unmatched",
    /** Money arrived on an order that carries such a void and granted nothing: an operator must release it or pay it back. */
    PaymentHeld = "purchase.payment_held",
    /** An operator released a held payment, and its order was settled. */
    PaymentReleased = "purchase.payment_released",
}
