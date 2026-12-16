import { builder } from "@starci/jest-preset"

/** The facts of one pending purchase a rail's confirmation is later aimed at. */
export interface PendingPurchase {
    readonly learnerId: string
    readonly plan: string
    readonly amountVnd: number
    readonly rail: string
    readonly orderCode: string
}

/** A valid pending SePay purchase of the monthly plan; override the fields that matter to the case. */
export const pendingPurchaseOf: (overrides?: Partial<PendingPurchase>) => PendingPurchase = builder<PendingPurchase>({
    learnerId: "10000000-0000-4000-8000-000000000041",
    plan: "monthly",
    amountVnd: 229_000,
    rail: "sepay",
    orderCode: "SEPAY-1001",
})
