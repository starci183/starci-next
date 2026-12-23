import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { ENTITLEMENT_SERVICE, type EntitlementService } from "@modules/domain/entitlement"
import { CLOCK } from "@modules/platform/clock"
import { COMMERCE_ENTITY_MANAGER } from "@modules/platform/database"
import { PurchaseEntity } from "./persistence/entities/purchase.entity"
import { PurchaseEventEntity } from "./persistence/entities/purchase-event.entity"
import { PurchaseSettlementService } from "./purchase-settlement.service"
import type { RailConfirmation } from "./purchase.contracts"

const NOW = new Date("2026-11-11T03:00:00.000Z")
const LATER = new Date("2026-11-12T03:00:00.000Z")
const LEARNER = "20000000-0000-4000-8000-000000000001"
const PURCHASE_ID = "30000000-0000-4000-8000-000000000001"
const HASH_SQL = 'SELECT * FROM "pg_catalog"."hashtextextended"($1, $2)'
const LOCK_SQL = 'SELECT * FROM "pg_catalog"."pg_advisory_xact_lock"($1)'

interface PurchaseInput {
    readonly status?: string
    readonly providerRef?: string | null
    readonly amountVnd?: number
    readonly confirmedAt?: Date | null
}

const purchaseEntity = (input: PurchaseInput = {}): PurchaseEntity =>
    Object.assign(new PurchaseEntity(), {
        id: "row-1",
        purchaseId: PURCHASE_ID,
        learnerId: LEARNER,
        plan: "monthly",
        amountVnd: input.amountVnd ?? 199_000,
        currency: "VND",
        rail: "sepay",
        orderCode: "SE-1",
        providerRef: input.providerRef ?? null,
        status: input.status ?? "pending",
        createdAt: NOW,
        updatedAt: NOW,
        expiresAt: LATER,
        confirmedAt: input.confirmedAt ?? null,
    })

const confirmationOf = (overrides: Partial<RailConfirmation> = {}): RailConfirmation => ({
    rail: "sepay",
    providerRef: "tx-1",
    orderCode: "SE-1",
    amount: 199_000,
    currency: "VND",
    state: "paid",
    ...overrides,
})

const build = async (locked: PurchaseEntity | null = purchaseEntity(), voided = false) => {
    const em = mockEntityManager({
        findOne: [PurchaseEntity, locked],
        exists: [PurchaseEventEntity, voided],
        find: [PurchaseEntity, []],
        update: [PurchaseEntity, { affected: 1 }],
        insert: [PurchaseEventEntity, { identifiers: [] }],
        query: [
            [HASH_SQL, [{ hashtextextended: "42" }]],
            [LOCK_SQL, [{}]],
        ],
    })
    queueQueryBuilders(em, [{ execute: { raw: [] } }])
    fakeTransaction(em)
    const entitlement = mock<EntitlementService>()
    entitlement.grantWith.mockResolvedValue({
        learnerId: LEARNER,
        premiumUntil: LATER.toISOString(),
        updatedAt: NOW.toISOString(),
    })
    entitlement.rebuildWith.mockResolvedValue({
        learnerId: LEARNER,
        premiumUntil: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
    })
    const moduleRef = await Test.createTestingModule({
        providers: [
            PurchaseSettlementService,
            { provide: COMMERCE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: ENTITLEMENT_SERVICE, useValue: entitlement },
        ],
    }).compile()
    return { service: moduleRef.get(PurchaseSettlementService), em, entitlement }
}

describe("PurchaseSettlementService", () => {
    it("settles a matching paid confirmation and grants entitlement", async () => {
        const { service, entitlement } = await build(purchaseEntity())

        const result = await service.apply(confirmationOf())

        expect(result.outcome).toBe("granted")
        expect(entitlement.grantWith).toHaveBeenCalled()
    })

    it("returns duplicate when the same providerRef was already paid", async () => {
        const { service, entitlement } = await build(purchaseEntity({ status: "paid", providerRef: "tx-1" }))

        const result = await service.apply(confirmationOf({ providerRef: "tx-1" }))

        expect(result).toEqual({ outcome: "duplicate" })
        expect(entitlement.grantWith).not.toHaveBeenCalled()
    })

    it("refuses unknown orders and mismatched amounts", async () => {
        const unknown = await build(null)
        await expect(unknown.service.apply(confirmationOf())).resolves.toEqual({
            outcome: "refused",
            reason: "order-unknown",
        })

        const mismatch = await build(purchaseEntity({ amountVnd: 199_000 }))
        await expect(mismatch.service.apply(confirmationOf({ amount: 100 }))).resolves.toEqual({
            outcome: "refused",
            reason: "amount-mismatch",
        })
    })

    it("refuses a payment whose void arrived first", async () => {
        const { service, entitlement } = await build(purchaseEntity(), true)

        await expect(service.apply(confirmationOf())).resolves.toEqual({ outcome: "refused", reason: "voided" })

        expect(entitlement.grantWith).not.toHaveBeenCalled()
    })

    it("revokes a paid purchase when voided and rebuilds entitlement", async () => {
        const { service, entitlement } = await build(
            purchaseEntity({ status: "paid", providerRef: "tx-1", confirmedAt: NOW }),
        )

        const result = await service.apply(confirmationOf({ state: "voided" }))

        expect(result.outcome).toBe("revoked")
        expect(entitlement.rebuildWith).toHaveBeenCalled()
    })
})
