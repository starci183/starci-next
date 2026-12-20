import { Test } from "@nestjs/testing"
import type { BusOutboxRow } from "@starci/bus"
import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { createBusDatabaseStore, type BusDatabaseStoreConfig } from "./bus-database.adapter"

const FACTORY: unique symbol = Symbol("spec.bus-database-adapter")
const NOW = new Date("2026-01-01T00:00:00.000Z")

const build = async (config: BusDatabaseStoreConfig) => {
    const moduleRef = await Test.createTestingModule({
        providers: [{ provide: FACTORY, useValue: createBusDatabaseStore }],
    }).compile()
    return moduleRef.get<typeof createBusDatabaseStore>(FACTORY)(config)
}

const ROW: BusOutboxRow = {
    id: "evt-1",
    topic: "order.paid",
    version: 3,
    payload: { orderId: "o-1" },
    dedupeKey: "order-o-1",
    correlationId: "corr-1",
    occurredAt: "2025-12-31T23:59:00.000Z",
}

describe("createBusDatabaseStore outbox claims", () => {
    it("claims pending outbox rows and marks them sent using the injected clock", async () => {
        const clock = new FakeClock(NOW)
        const entityManager = mockEntityManager()
        entityManager.query.mockResolvedValue([
            { id: "evt-1", topic: "order.paid", payload: { ok: true }, headers: { version: 2 } },
        ])

        const store = await build({ entityManager, clock, schema: "commerce" })
        const rows = await store.readPending(10)

        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({ id: "evt-1", topic: "order.paid", version: 2, occurredAt: NOW.toISOString() })
        await store.markSent(["evt-1"])
        expect(entityManager.query).toHaveBeenCalledTimes(2)
    })

    it("claims under the default schema, worker and lease, and maps headers, aggregate ids and dates", async () => {
        const entityManager = mockEntityManager()
        entityManager.query.mockResolvedValue([
            {
                id: "evt-2",
                topic: "order.shipped",
                payload: null,
                headers: { dedupeKey: "ship-1", correlationId: "corr-2", occurredAt: "2025-12-30T00:00:00.000Z" },
            },
            { id: "evt-3", topic: "order.shipped", aggregate_id: "o-3", payload: 1, created_at: new Date(5_000) },
            { id: "evt-4", topic: "order.shipped", payload: 2, headers: "not a record", created_at: "" },
        ])
        const store = await build({ entityManager, clock: new FakeClock(NOW) })

        const rows = await store.readPending(5)

        expect(entityManager.query).toHaveBeenCalledWith('SELECT * FROM "public"."message_outbox_claim"($1, $2, $3, $4)', [
            "bus-relay",
            5,
            30,
            NOW.toISOString(),
        ])
        expect(rows).toEqual([
            {
                id: "evt-2",
                topic: "order.shipped",
                version: 1,
                payload: null,
                dedupeKey: "ship-1",
                correlationId: "corr-2",
                occurredAt: "2025-12-30T00:00:00.000Z",
            },
            {
                id: "evt-3",
                topic: "order.shipped",
                version: 1,
                payload: 1,
                dedupeKey: "o-3",
                correlationId: "",
                occurredAt: new Date(5_000).toISOString(),
            },
            {
                id: "evt-4",
                topic: "order.shipped",
                version: 1,
                payload: 2,
                dedupeKey: "evt-4",
                correlationId: "",
                occurredAt: NOW.toISOString(),
            },
        ])
    })

})

describe("createBusDatabaseStore outbox writes", () => {
    it("enqueues an outbox row on the transaction it is given, with its headers as JSON", async () => {
        const entityManager = mockEntityManager()
        const tx = mockEntityManager()
        tx.query.mockResolvedValue([])
        const store = await build({ entityManager, clock: new FakeClock(NOW), schema: "commerce" })

        await store.writeOutbox(tx, ROW)

        expect(tx.query).toHaveBeenCalledWith(
            'SELECT * FROM "commerce"."message_outbox_enqueue"($1, $2, $3, $4, $5, $6, $7, $8)',
            [
                "evt-1",
                "order.paid",
                "order.paid",
                "order.paid",
                "order-o-1",
                JSON.stringify({ orderId: "o-1" }),
                JSON.stringify({ version: 3, dedupeKey: "order-o-1", correlationId: "corr-1", occurredAt: ROW.occurredAt }),
                ROW.occurredAt,
            ],
        )
        expect(entityManager.query).not.toHaveBeenCalled()
    })

    it("falls back to its own manager when the transaction handle is not a manager", async () => {
        const entityManager = mockEntityManager()
        entityManager.query.mockResolvedValue([])
        const store = await build({ entityManager, clock: new FakeClock(NOW), workerId: "relay-2", leaseSeconds: 5 })

        await store.writeOutbox({ not: "a manager" }, ROW)
        await store.readPending(1)

        expect(entityManager.query).toHaveBeenCalledTimes(2)
        expect(entityManager.query).toHaveBeenLastCalledWith(expect.stringContaining("message_outbox_claim"), [
            "relay-2",
            1,
            5,
            NOW.toISOString(),
        ])
    })

    it("marks nothing for an empty list and each id in order otherwise", async () => {
        const entityManager = mockEntityManager()
        entityManager.query.mockResolvedValue([])
        const store = await build({ entityManager, clock: new FakeClock(NOW) })

        await store.markSent([])
        expect(entityManager.query).not.toHaveBeenCalled()

        await store.markSent(["a", "b"])
        expect(entityManager.query.mock.calls.map((call) => call[1])).toEqual([
            ["a", NOW.toISOString()],
            ["b", NOW.toISOString()],
        ])
    })

})

describe("createBusDatabaseStore inbox and transactions", () => {
    it("claims an inbox key and reads either answer column, refusing when none says claimed", async () => {
        const entityManager = mockEntityManager()
        const store = await build({ entityManager, clock: new FakeClock(NOW) })

        entityManager.query.mockResolvedValueOnce([{ message_inbox_claim: true }])
        await expect(store.claimInbox(undefined, "mailer", "order-o-1")).resolves.toBe(true)
        expect(entityManager.query).toHaveBeenCalledWith(
            'SELECT * FROM "public"."message_inbox_claim"($1, $2, $3, $4, $5)',
            ["mailer", "order-o-1", "", "{}", NOW.toISOString()],
        )

        entityManager.query.mockResolvedValueOnce([{ claimed: true }])
        await expect(store.claimInbox(undefined, "mailer", "order-o-1")).resolves.toBe(true)
        entityManager.query.mockResolvedValueOnce([{ message_inbox_claim: false }])
        await expect(store.claimInbox(undefined, "mailer", "order-o-1")).resolves.toBe(false)
        entityManager.query.mockResolvedValueOnce([])
        await expect(store.claimInbox(undefined, "mailer", "order-o-1")).resolves.toBe(false)
    })

    it("claims the inbox on the transaction it is given", async () => {
        const entityManager = mockEntityManager()
        const tx = mockEntityManager()
        tx.query.mockResolvedValue([{ claimed: true }])
        const store = await build({ entityManager, clock: new FakeClock(NOW) })

        await expect(store.claimInbox(tx, "mailer", "k")).resolves.toBe(true)

        expect(entityManager.query).not.toHaveBeenCalled()
    })

    it("runs work in a transaction of its manager and answers its result", async () => {
        const transaction = fakeTransaction(mockEntityManager())
        const store = await build({ entityManager: transaction.em, clock: new FakeClock(NOW) })

        expect(store.withTransaction).toBeInstanceOf(Function)
        await expect(
            store.withTransaction?.((tx) => Promise.resolve(tx === undefined ? "none" : "tx")),
        ).resolves.toBe("tx")
        expect(transaction.outcomes).toEqual(["commit"])
    })
})
