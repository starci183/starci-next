import type { PremiumTerm } from "@modules/domain/entitlement"
import type { PurchaseEntity } from "./persistence/entities/purchase.entity"
import type { PaymentRail, Purchase, PurchaseStatus } from "./purchase.contracts"

/** Narrows a stored plan string to a `PremiumTerm`. */
export const toPurchasePlan = (value: string): PremiumTerm => (value === "yearly" ? "yearly" : "monthly")

/** Narrows a stored rail string to a `PaymentRail`. */
export const toPaymentRail = (value: string): PaymentRail => (value === "payos" ? "payos" : "sepay")

const toStatus = (value: string): PurchaseStatus => {
    switch (value) {
        case "paid":
        case "failed":
        case "canceled":
        case "expired":
        case "voided":
            return value
        default:
            return "pending"
    }
}

/** Maps a persisted `PurchaseEntity` to the public `Purchase` view. */
export const toPurchaseView = (row: PurchaseEntity): Purchase => ({
    purchaseId: row.purchaseId,
    learnerId: row.learnerId,
    plan: toPurchasePlan(row.plan),
    amountVnd: row.amountVnd,
    currency: row.currency,
    rail: toPaymentRail(row.rail),
    orderCode: row.orderCode,
    providerRef: row.providerRef,
    status: toStatus(row.status),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    confirmedAt: row.confirmedAt === null ? null : row.confirmedAt.toISOString(),
})
