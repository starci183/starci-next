import { EntitlementService } from "@modules/domain/entitlement"
import { PurchaseService, PurchaseSettlementService } from "@modules/domain/purchase"
import { WEBHOOK_SEPAY_SECRET, sepayIpnOf, type SepayIpnFacts } from "../../fixtures/builders/webhook.builder"
import { commerceLedgerOf } from "../../world/commerce-ledger.sql"
import { countRevokedNotices } from "../../world/persistence.sql"
import { passOnAndKeep, passOnRecordedEvents, premiumLearningWorldModule } from "../../world/premium-world.options"
import { useTestWorld } from "../../world/use-test-world"

/** A learner no purchase belongs to, who receives only the grant a case compares against. */
const REFERENCE_LEARNER = "50000000-0000-4000-8000-000000000001"

/** Posts one SePay IPN with the facts a case names, under the genuine IPN secret key. */
const sepayDelivery = (purchases: PurchaseService, facts: SepayIpnFacts): Promise<unknown> =>
    purchases.recordSepayDelivery({
        rawBody: Buffer.from(JSON.stringify(sepayIpnOf(facts))),
        secretKey: WEBHOOK_SEPAY_SECRET,
    })

/**
 * Q-W2-VOID over the real local stack: a verified SePay TRANSACTION_VOID of a paid order takes back exactly the Premium
 * time that order added, shifts a later purchase's extension back by it, tells the learner once, and changes nothing more
 * when SePay repeats it.
 */
describe("premium void (integration)", () => {
    const world = useTestWorld({ modules: [premiumLearningWorldModule] })
    const purchases = (): PurchaseService => world.resolve(PurchaseService)
    const ledger = commerceLedgerOf(() => world.db.primary, 6)
    const noticesOf = async (learnerId: string): Promise<number> => {
        await passOnRecordedEvents(world)
        return countRevokedNotices(world.db.primary, learnerId)
    }

    it("commerce/void-revokes-its-own-term: voiding the first of two paid orders leaves exactly the second order's term", async () => {
        const first = await ledger.pendingOn("sepay")
        const second = await ledger.pendingFor("sepay", first.learnerId)
        await sepayDelivery(purchases(), { orderCode: first.orderCode, reference: "ref-first" })
        await sepayDelivery(purchases(), { orderCode: second.orderCode, reference: "ref-second" })
        const confirmedSecond = await ledger.confirmedAtOf("sepay", second.orderCode)
        const onlySecond = await world
            .resolve(EntitlementService)
            .grant({ learnerId: REFERENCE_LEARNER, term: "monthly", confirmedAt: confirmedSecond ?? new Date(0) })

        await expect(
            sepayDelivery(purchases(), {
                orderCode: first.orderCode,
                reference: "ref-first",
                notificationType: "TRANSACTION_VOID",
            }),
        ).resolves.toMatchObject({ outcome: "revoked", entitlement: { premiumUntil: onlySecond.premiumUntil } })

        expect(await ledger.purchaseOf("sepay", first.orderCode)).toEqual([
            { status: "voided", provider_ref: "ref-first" },
        ])
        expect(await ledger.purchaseOf("sepay", second.orderCode)).toEqual([
            { status: "paid", provider_ref: "ref-second" },
        ])
        expect(await ledger.eventsOf("sepay", first.orderCode)).toEqual(["paid", "payment-voided", "premium-revoked"])
        expect(await ledger.premiumOf(first.learnerId)).toBe(onlySecond.premiumUntil)
        expect(await noticesOf(first.learnerId)).toBe(1)
    })

    it("commerce/void-before-payment: a payment notice that arrives after its void grants nothing, however often it is sent", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        const paid = { orderCode, reference: "ref-early-void" }

        await sepayDelivery(purchases(), { ...paid, notificationType: "TRANSACTION_VOID" })
        await expect(sepayDelivery(purchases(), paid)).resolves.toEqual({ outcome: "refused", reason: "voided" })
        await expect(sepayDelivery(purchases(), paid)).resolves.toEqual({ outcome: "refused", reason: "voided" })

        expect(await ledger.purchaseOf("sepay", orderCode)).toEqual([{ status: "pending", provider_ref: null }])
        expect(await ledger.eventsOf("sepay", orderCode)).toEqual(["payment-voided", "confirmation-refused"])
        expect(await ledger.premiumOf(learnerId)).toBeNull()
    })

    it("commerce/void-then-repeated-payment: a paid notice repeated after its void is acknowledged and grants nothing back", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        const paid = { orderCode, reference: "ref-repeated" }
        await sepayDelivery(purchases(), paid)
        await sepayDelivery(purchases(), { ...paid, notificationType: "TRANSACTION_VOID" })
        const ended = await ledger.premiumOf(learnerId)

        await expect(sepayDelivery(purchases(), paid)).resolves.toEqual({ outcome: "refused", reason: "voided" })

        expect(await ledger.premiumOf(learnerId)).toBe(ended)
    })

    it("commerce/void-is-idempotent: a repeated void, or a void of the only order, never revokes twice", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        await sepayDelivery(purchases(), { orderCode, reference: "ref-only" })
        const granted = await ledger.premiumOf(learnerId)
        const voidOf = { orderCode, reference: "ref-only", notificationType: "TRANSACTION_VOID" }

        await expect(sepayDelivery(purchases(), voidOf)).resolves.toMatchObject({ outcome: "revoked" })
        const ended = await ledger.premiumOf(learnerId)
        await expect(sepayDelivery(purchases(), voidOf)).resolves.toEqual({ outcome: "refused", reason: "voided" })

        expect(ended).not.toBeNull()
        expect(new Date(ended ?? 0).getTime()).toBeLessThan(new Date(granted ?? 0).getTime())
        expect(await ledger.premiumOf(learnerId)).toBe(ended)
        expect(await ledger.eventsOf("sepay", orderCode)).toEqual(["paid", "payment-voided", "premium-revoked"])
        expect(await noticesOf(learnerId)).toBe(1)
    })
})

/**
 * Voids that do not name the payment that paid the order: they take no Premium away, and while one stays unexplained its
 * order grants none either, so money that may have gone back never buys Premium and nobody loses what they paid for.
 */
describe("premium void of another payment (integration)", () => {
    const world = useTestWorld({ modules: [premiumLearningWorldModule] })
    const purchases = (): PurchaseService => world.resolve(PurchaseService)
    const ledger = commerceLedgerOf(() => world.db.primary, 8)
    const noticesOf = async (learnerId: string): Promise<number> => {
        await passOnRecordedEvents(world)
        return countRevokedNotices(world.db.primary, learnerId)
    }

    it("commerce/void-of-another-payment: a paid order keeps its Premium when the void names another payment", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        await sepayDelivery(purchases(), { orderCode, reference: "ref-kept" })
        await sepayDelivery(purchases(), { orderCode, reference: "ref-second-payment" })
        const granted = await ledger.premiumOf(learnerId)
        const voidOf = (reference: string): Promise<unknown> =>
            sepayDelivery(purchases(), { orderCode, reference, notificationType: "TRANSACTION_VOID" })

        await expect(voidOf("ref-second-payment")).resolves.toEqual({ outcome: "refused", reason: "voided" })
        await expect(voidOf("ref-never-seen")).resolves.toEqual({ outcome: "refused", reason: "void-unmatched" })

        expect(granted).not.toBeNull()
        expect(await ledger.premiumOf(learnerId)).toBe(granted)
        expect(await ledger.purchaseOf("sepay", orderCode)).toEqual([{ status: "paid", provider_ref: "ref-kept" }])
        expect(await noticesOf(learnerId)).toBe(0)
    })

    it("commerce/held-payment-is-released: an operator settles a held payment once, and nothing that is not held", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        const settlement = world.resolve(PurchaseSettlementService)
        const held = { rail: "sepay", orderCode, providerRef: "ref-held" } as const
        await sepayDelivery(purchases(), {
            orderCode,
            reference: "ref-unknown",
            notificationType: "TRANSACTION_VOID",
        })
        await expect(settlement.release(held)).rejects.toMatchObject({ code: "PURCHASE_PAYMENT_NOT_HELD" })
        await sepayDelivery(purchases(), { orderCode, reference: "ref-held" })
        expect(await ledger.premiumOf(learnerId)).toBeNull()
        const other = await ledger.pendingOn("sepay")
        await expect(settlement.release({ ...held, orderCode: other.orderCode })).rejects.toMatchObject({
            code: "PURCHASE_PAYMENT_NOT_HELD",
        })

        const granted = await settlement.release(held)

        expect(await ledger.premiumOf(learnerId)).toBe(granted.premiumUntil)
        expect(await ledger.purchaseOf("sepay", orderCode)).toEqual([{ status: "paid", provider_ref: "ref-held" }])
        await expect(settlement.release(held)).rejects.toMatchObject({ code: "PURCHASE_NOT_PAYABLE" })
        await expect(sepayDelivery(purchases(), { orderCode, reference: "ref-held" })).resolves.toEqual({
            outcome: "duplicate",
        })
        expect(await ledger.premiumOf(learnerId)).toBe(granted.premiumUntil)
    })

    it("commerce/unexplained-void-holds-the-order: a payment grants nothing until the void's own payment is on record", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        await sepayDelivery(purchases(), {
            orderCode,
            reference: "ref-unexplained",
            notificationType: "TRANSACTION_VOID",
        })

        await expect(sepayDelivery(purchases(), { orderCode, reference: "ref-new" })).resolves.toEqual({
            outcome: "refused",
            reason: "void-unmatched",
        })
        expect(await ledger.premiumOf(learnerId)).toBeNull()

        await sepayDelivery(purchases(), { orderCode, reference: "ref-unexplained" })
        await expect(sepayDelivery(purchases(), { orderCode, reference: "ref-new" })).resolves.toMatchObject({
            outcome: "granted",
        })
    })
})

/** The bus may hand the same event over again: through the real consumer and inbox it changes nothing a second time. */
describe("a redelivered refund (integration)", () => {
    const world = useTestWorld({ modules: [premiumLearningWorldModule] })
    const ledger = commerceLedgerOf(() => world.db.primary, 9)

    it("commerce/redelivered-refund: the same envelope delivered twice stores one notice", async () => {
        const { learnerId, orderCode } = await ledger.pendingOn("sepay")
        const paid = { orderCode, reference: "ref-again" }
        await sepayDelivery(world.resolve(PurchaseService), paid)
        await sepayDelivery(world.resolve(PurchaseService), { ...paid, notificationType: "TRANSACTION_VOID" })
        const { envelopes, redeliver } = await passOnAndKeep(world)
        expect(envelopes.map((envelope) => envelope.topic)).toEqual([
            "commerce.entitlement-granted",
            "commerce.entitlement-revoked",
        ])

        await redeliver()

        expect(await countRevokedNotices(world.db.primary, learnerId)).toBe(1)
    })
})
