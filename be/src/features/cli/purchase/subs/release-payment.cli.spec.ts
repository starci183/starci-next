import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { PurchaseSettlementService } from "@modules/domain/purchase"
import { ReleasePaymentCli } from "./release-payment.cli"

const build = async () => {
    const settlement = mock<PurchaseSettlementService>()
    settlement.release.mockResolvedValue({
        learnerId: "10000000-0000-4000-8000-0000000000c1",
        premiumUntil: "2027-01-31T12:30:00.000Z",
        updatedAt: "2026-12-31T12:30:00.000Z",
    })
    const moduleRef = await Test.createTestingModule({
        providers: [ReleasePaymentCli, { provide: PurchaseSettlementService, useValue: settlement }],
    }).compile()
    return { command: moduleRef.get(ReleasePaymentCli), settlement }
}

describe("ReleasePaymentCli", () => {
    it("releases the payment the options name, once", async () => {
        const { command, settlement } = await build()

        await command.run([], { rail: "sepay", order: "SE-1", payment: "tx-2" })

        expect(settlement.release).toHaveBeenCalledTimes(1)
        expect(settlement.release).toHaveBeenCalledWith({ rail: "sepay", orderCode: "SE-1", providerRef: "tx-2" })
    })

    it("takes the options as given", async () => {
        const { command } = await build()

        expect(command.parseRail("payos")).toBe("payos")
        expect(command.parseOrder("SE-1")).toBe("SE-1")
        expect(command.parsePayment("tx-2")).toBe("tx-2")
    })
})
