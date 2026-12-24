import type { EntityManager } from "typeorm"
import { entitlementEntities } from "@modules/domain/entitlement"
import { purchaseEntities } from "@modules/domain/purchase"
import { pendingPurchaseOf, type PendingPurchase } from "./commerce.builder"
import { entityOf } from "./lesson.builder"

const PurchaseEntity = entityOf(purchaseEntities, "PurchaseEntity")
const EntitlementEntity = entityOf(entitlementEntities, "EntitlementEntity")

/** When every row of a spec was written. */
const WRITTEN_AT = new Date("2026-01-01T00:00:00.000Z")

/** An end no run reaches: an order stays payable and Premium stays active under the real clock of a world. */
const FAR_END = new Date("2099-01-01T00:00:00.000Z")

/** Stores one pending purchase and answers the facts it was written with. */
export const persistPendingPurchase = async (
    manager: EntityManager | undefined,
    overrides?: Partial<PendingPurchase>,
): Promise<PendingPurchase> => {
    const purchase = pendingPurchaseOf(overrides)
    await manager
        ?.createQueryBuilder(PurchaseEntity, "purchases")
        .insert()
        .into(PurchaseEntity)
        .values({
            ...purchase,
            currency: "VND",
            status: "pending",
            createdAt: WRITTEN_AT,
            updatedAt: WRITTEN_AT,
            expiresAt: FAR_END,
        })
        .execute()
    return purchase
}

/** Gives a learner Premium until a far instant, as commerce stores it. */
export const persistPremium = async (manager: EntityManager | undefined, learnerId: string): Promise<void> => {
    await manager
        ?.createQueryBuilder(EntitlementEntity, "entitlements")
        .insert()
        .into(EntitlementEntity)
        .values({ learnerId, premiumUntil: FAR_END, updatedAt: WRITTEN_AT })
        .execute()
}
