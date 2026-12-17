import { Test } from "@nestjs/testing"
import { PurchaseEntity } from "./persistence/entities/purchase.entity"
import { toPaymentRail, toPurchasePlan, toPurchaseView } from "./purchase.mapper"

const PURCHASE_MAPPER = Symbol("purchase.mapper")

interface PurchaseMapperExports {
    readonly toPaymentRail: typeof toPaymentRail
    readonly toPurchasePlan: typeof toPurchasePlan
    readonly toPurchaseView: typeof toPurchaseView
}

const build = async (): Promise<PurchaseMapperExports> => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: PURCHASE_MAPPER, useFactory: () => ({ toPaymentRail, toPurchasePlan, toPurchaseView }) }],
    }).compile()
    return moduleRef.get<PurchaseMapperExports>(PURCHASE_MAPPER)
}

describe("purchase mapper", () => {
    it("maps a purchase entity to its public view", async () => {
        const mapper = await build()
        const now = new Date("2026-11-11T03:00:00.000Z")
        const row = Object.assign(new PurchaseEntity(), {
            id: "row-1",
            purchaseId: "p-1",
            learnerId: "l-1",
            plan: "yearly",
            amountVnd: 1_990_000,
            currency: "VND",
            rail: "payos",
            orderCode: "1001",
            providerRef: "ref-1",
            status: "paid",
            createdAt: now,
            updatedAt: now,
            expiresAt: now,
            confirmedAt: now,
        })

        expect(mapper.toPurchaseView(row)).toMatchObject({
            purchaseId: "p-1",
            plan: "yearly",
            rail: "payos",
            status: "paid",
            confirmedAt: now.toISOString(),
        })
    })
})
