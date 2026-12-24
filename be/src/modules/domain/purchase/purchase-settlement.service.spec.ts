import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { ENTITLEMENT_SERVICE, type EntitlementService } from "@modules/domain/entitlement"
import { CLOCK } from "@modules/platform/clock"
import { COMMERCE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { PurchaseEntity } from "./persistence/entities/purchase.entity"
import { PurchaseEventEntity } from "./persistence/entities/purchase-event.entity"
import { PurchaseSettlementService } from "./purchase-settlement.service"
import type { RailConfirmation } from "./purchase.contracts"
import { PurchaseLogEvent } from "./purchase.log-events"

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

const noticeEntity = (
    kind: string,
    reason: string,
    providerRef: string,
    purchaseId: string = PURCHASE_ID,
): PurchaseEventEntity =>
    Object.assign(new PurchaseEventEntity(), { kind, reason, providerRef, purchaseId, rail: "sepay" })

const build = async (
    locked: PurchaseEntity | null = purchaseEntity(),
    notices: ReadonlyArray<PurchaseEventEntity> = [],
) => {
    const logger = mock<Logger>()
    const em = mockEntityManager({
        findOne: [PurchaseEntity, locked],
        find: [
            [PurchaseEntity, []],
            [PurchaseEventEntity, [...notices]],
        ],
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
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(PurchaseSettlementService), em, entitlement, logger }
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
})

describe("PurchaseSettlementService release", () => {
    it("settles a held payment once an operator releases it", async () => {
        const { service, entitlement, logger } = await build(purchaseEntity(), [
            noticeEntity("payment-voided", "void-unmatched", "tx-9"),
            noticeEntity("confirmation-refused", "void-unmatched", "tx-1"),
        ])
        const held = { rail: "sepay", orderCode: "SE-1", providerRef: "tx-1" } as const

        await expect(service.release(held)).resolves.toMatchObject({ learnerId: LEARNER })

        expect(entitlement.grantWith).toHaveBeenCalledTimes(1)
        expect(logger.info).toHaveBeenCalledWith(PurchaseLogEvent.PaymentReleased, held)
    })

    it("releases nothing for an unknown order, a payment that is not held or an order settled meanwhile", async () => {
        const held = { rail: "sepay", orderCode: "SE-1", providerRef: "tx-1" } as const
        const heldNotice = noticeEntity("confirmation-refused", "void-unmatched", "tx-1")

        await expect((await build(null)).service.release(held)).rejects.toMatchObject({
            code: "PURCHASE_ORDER_NOT_FOUND",
        })
        await expect((await build()).service.release(held)).rejects.toMatchObject({ code: "PURCHASE_PAYMENT_NOT_HELD" })
        const elsewhere = await build(purchaseEntity(), [
            noticeEntity("confirmation-refused", "void-unmatched", "tx-1", "30000000-0000-4000-8000-000000000002"),
        ])
        await expect(elsewhere.service.release(held)).rejects.toMatchObject({ code: "PURCHASE_PAYMENT_NOT_HELD" })
        expect(elsewhere.entitlement.grantWith).not.toHaveBeenCalled()
        const settled = await build(purchaseEntity({ status: "paid", providerRef: "tx-3" }), [heldNotice])
        await expect(settled.service.release(held)).rejects.toMatchObject({ code: "PURCHASE_NOT_PAYABLE" })
        expect(settled.entitlement.grantWith).not.toHaveBeenCalled()
    })
})

describe("PurchaseSettlementService voids", () => {
    it("refuses a payment whose void arrived first", async () => {
        const { service, entitlement } = await build(purchaseEntity(), [
            noticeEntity("payment-voided", "void-unmatched", "tx-1"),
        ])

        await expect(service.apply(confirmationOf())).resolves.toEqual({ outcome: "refused", reason: "voided" })

        expect(entitlement.grantWith).not.toHaveBeenCalled()
    })

    it("keeps a paid purchase when a void names a payment no notice ever named, and alerts an operator", async () => {
        const { service, entitlement, logger } = await build(purchaseEntity({ status: "paid", providerRef: "tx-1" }))

        await expect(service.apply(confirmationOf({ state: "voided", providerRef: "tx-2" }))).resolves.toEqual({
            outcome: "refused",
            reason: "void-unmatched",
        })

        expect(entitlement.rebuildWith).not.toHaveBeenCalled()
        expect(logger.warn).toHaveBeenCalledWith(PurchaseLogEvent.VoidUnmatched, {
            rail: "sepay",
            orderCode: "SE-1",
            providerRef: "tx-2",
        })
    })

    it("only records the void of a payment that was refused, without an alert", async () => {
        const { service, entitlement, logger } = await build(purchaseEntity({ status: "paid", providerRef: "tx-1" }), [
            noticeEntity("confirmation-refused", "already-paid", "tx-2"),
        ])

        await expect(service.apply(confirmationOf({ state: "voided", providerRef: "tx-2" }))).resolves.toEqual({
            outcome: "refused",
            reason: "voided",
        })

        expect(entitlement.rebuildWith).not.toHaveBeenCalled()
        expect(logger.warn).not.toHaveBeenCalled()
    })

    it("grants nothing on an order that carries an unexplained void, and alerts an operator", async () => {
        const { service, entitlement, logger } = await build(purchaseEntity(), [
            noticeEntity("payment-voided", "void-unmatched", "tx-9"),
        ])

        await expect(service.apply(confirmationOf())).resolves.toEqual({ outcome: "refused", reason: "void-unmatched" })

        expect(entitlement.grantWith).not.toHaveBeenCalled()
        expect(logger.warn).toHaveBeenCalledWith(PurchaseLogEvent.PaymentHeld, {
            rail: "sepay",
            orderCode: "SE-1",
            providerRef: "tx-1",
        })
    })

    it("refuses another payment of a voided purchase as not payable", async () => {
        const { service, entitlement } = await build(purchaseEntity({ status: "voided", providerRef: "tx-1" }))

        await expect(service.apply(confirmationOf({ providerRef: "tx-2" }))).resolves.toEqual({
            outcome: "refused",
            reason: "not-payable",
        })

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
