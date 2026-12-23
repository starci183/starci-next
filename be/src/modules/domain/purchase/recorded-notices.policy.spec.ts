import { Test } from "@nestjs/testing"
import { noticeHistoryOf, type RecordedNotice } from "./recorded-notices.policy"

const ORDER = "60000000-0000-4000-8000-000000000001"

const voidOf = (providerRef: string, reason = "void-unmatched"): RecordedNotice => ({
    kind: "payment-voided",
    reason,
    providerRef,
    purchaseId: ORDER,
})
const refusalOf = (providerRef: string, reason = "already-paid"): RecordedNotice => ({
    kind: "confirmation-refused",
    reason,
    providerRef,
    purchaseId: ORDER,
})

const POLICY: unique symbol = Symbol("purchase.recorded-notices-policy")
const policies = { noticeHistoryOf }

describe("recorded notices policy", () => {
    let subject: typeof policies
    beforeEach(async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [{ provide: POLICY, useFactory: () => policies }],
        }).compile()
        subject = moduleRef.get<typeof policies>(POLICY)
    })

    it("knows nothing of a payment no notice named", () => {
        expect(subject.noticeHistoryOf([], "tx-1")).toEqual({
            voided: false,
            heldOn: null,
            refusedBefore: false,
            unexplainedVoid: false,
        })
    })

    it("finds the void of the payment itself", () => {
        expect(subject.noticeHistoryOf([voidOf("tx-1")], "tx-1")).toEqual({
            voided: true,
            heldOn: null,
            refusedBefore: false,
            unexplainedVoid: false,
        })
    })

    it("holds a void of an unknown payment as unexplained until that payment's own notice is on record", () => {
        expect(subject.noticeHistoryOf([voidOf("tx-9")], "tx-1").unexplainedVoid).toBe(true)
        expect(subject.noticeHistoryOf([voidOf("tx-9"), refusalOf("tx-9")], "tx-1").unexplainedVoid).toBe(false)
    })

    it("does not hold a void that was matched when it arrived", () => {
        expect(subject.noticeHistoryOf([voidOf("tx-9", "voided")], "tx-1").unexplainedVoid).toBe(false)
    })

    it("knows a held payment, until that payment is voided itself", () => {
        const held = refusalOf("tx-2", "void-unmatched")

        expect(subject.noticeHistoryOf([voidOf("tx-9"), held], "tx-2").heldOn).toBe(ORDER)
        expect(subject.noticeHistoryOf([voidOf("tx-9"), held, voidOf("tx-2", "voided")], "tx-2").heldOn).toBeNull()
        expect(subject.noticeHistoryOf([refusalOf("tx-2")], "tx-2").heldOn).toBeNull()
    })

    it("knows a payment that was refused before", () => {
        expect(subject.noticeHistoryOf([refusalOf("tx-2")], "tx-2").refusedBefore).toBe(true)
    })
})
