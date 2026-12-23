import { Test } from "@nestjs/testing"
import { noticeHistoryOf, type RecordedNotice } from "./recorded-notices.policy"

const voidOf = (providerRef: string, reason = "void-unmatched"): RecordedNotice => ({
    kind: "payment-voided",
    reason,
    providerRef,
})
const refusalOf = (providerRef: string): RecordedNotice => ({
    kind: "confirmation-refused",
    reason: "already-paid",
    providerRef,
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
        expect(subject.noticeHistoryOf([], "tx-1")).toEqual({ voided: false, refusedBefore: false, unexplainedVoid: false })
    })

    it("finds the void of the payment itself", () => {
        expect(subject.noticeHistoryOf([voidOf("tx-1")], "tx-1")).toEqual({
            voided: true,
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

    it("knows a payment that was refused before", () => {
        expect(subject.noticeHistoryOf([refusalOf("tx-2")], "tx-2").refusedBefore).toBe(true)
    })
})
