import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { PAYOS_CLIENT, type PayosClient } from "@modules/integrations/payos"
import { SEPAY_CLIENT, type SepayClient } from "@modules/integrations/sepay"
import { CLOCK } from "@modules/platform/clock"
import { COMMERCE_ENTITY_MANAGER } from "@modules/platform/database"
import { ok } from "@modules/platform/primitives"
import { PurchaseErrorCode } from "./errors/purchase.error"
import { PurchaseEntity } from "./persistence/entities/purchase.entity"
import { PurchaseEventEntity } from "./persistence/entities/purchase-event.entity"
import { PURCHASE_OPTIONS } from "./purchase.decorators"
import { PurchaseSettlementService } from "./purchase-settlement.service"
import { PurchaseService } from "./purchase.service"

const NOW = new Date("2026-11-11T03:00:00.000Z")
const LATER = new Date("2026-11-12T03:00:00.000Z")
const LEARNER = "20000000-0000-4000-8000-000000000001"
const PURCHASE_ID = "30000000-0000-4000-8000-000000000001"

const savedPurchase = (status = "pending", expiresAt: Date = LATER): PurchaseEntity =>
    Object.assign(new PurchaseEntity(), {
        id: "row-1",
        purchaseId: PURCHASE_ID,
        learnerId: LEARNER,
        plan: "monthly",
        amountVnd: 199_000,
        currency: "VND",
        rail: "sepay",
        orderCode: "SE-1",
        providerRef: null,
        status,
        createdAt: NOW,
        updatedAt: NOW,
        expiresAt,
        confirmedAt: null,
    })

const build = async (found: PurchaseEntity | null = savedPurchase()) => {
    const em = mockEntityManager({
        findOne: [PurchaseEntity, found],
        save: [PurchaseEntity, savedPurchase()],
        update: [PurchaseEntity, { affected: 1 }],
        insert: [PurchaseEventEntity, { identifiers: [] }],
    })
    fakeTransaction(em)
    const sepay = mock<SepayClient>()
    sepay.createCheckout.mockReturnValue(
        ok({
            rail: "sepay",
            orderCode: "SE-1",
            amount: 199_000,
            redirect: { method: "POST", url: "https://sepay.example/pay", fields: { order: "SE-1" } },
        }),
    )
    const payos = mock<PayosClient>()
    payos.createCheckout.mockResolvedValue(
        ok({
            rail: "payos",
            providerRef: "PO-1",
            orderCode: 1001,
            amount: 199_000,
            redirect: { method: "GET", url: "https://payos.example/pay" },
        }),
    )
    const settlement = mock<PurchaseSettlementService>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            PurchaseService,
            { provide: COMMERCE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: SEPAY_CLIENT, useValue: sepay },
            { provide: PAYOS_CLIENT, useValue: payos },
            { provide: PurchaseSettlementService, useValue: settlement },
            { provide: PURCHASE_OPTIONS, useValue: { returnBaseUrl: "https://app.example" } },
        ],
    }).compile()
    return { service: moduleRef.get(PurchaseService), em, sepay, payos, settlement }
}

describe("PurchaseService", () => {
    it("creates a pending checkout on the requested rail", async () => {
        const { service, em } = await build(null)

        const checkout = await service.createCheckout({ learnerId: LEARNER, plan: "monthly", rail: "sepay" })

        expect(em.save).toHaveBeenCalled()
        expect(checkout.rail).toBe("sepay")
        expect(checkout.redirect.url).toBe("https://sepay.example/pay")
    })

    it("reads a purchase view and throws OrderNotFound when missing", async () => {
        const present = await build(savedPurchase())
        await expect(present.service.purchaseView(LEARNER, PURCHASE_ID)).resolves.toMatchObject({
            purchaseId: PURCHASE_ID,
            status: "pending",
        })

        const missing = await build(null)
        await expect(missing.service.purchaseView(LEARNER, PURCHASE_ID)).rejects.toMatchObject({
            code: PurchaseErrorCode.OrderNotFound,
        })
    })

    it("cancels a pending purchase", async () => {
        const { service, em } = await build(savedPurchase("pending"))

        const canceled = await service.cancel(LEARNER, PURCHASE_ID)

        expect(canceled.status).toBe("canceled")
        expect(em.update).toHaveBeenCalled()
        expect(em.insert).toHaveBeenCalled()
    })
})
