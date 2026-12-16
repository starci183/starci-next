import { Test } from "@nestjs/testing"
import { FakeClock, mockEntityManager } from "@starci/jest-preset"
import { createBusDatabaseStore } from "./bus-database.adapter"

const FACTORY: unique symbol = Symbol("spec.bus-database-adapter")

describe("createBusDatabaseStore", () => {
    it("claims pending outbox rows and marks them sent using the injected clock", async () => {
        const moduleRef = await Test.createTestingModule({
            providers: [{ provide: FACTORY, useValue: createBusDatabaseStore }],
        }).compile()
        const create = moduleRef.get<typeof createBusDatabaseStore>(FACTORY)
        const now = new Date("2026-01-01T00:00:00.000Z")
        const clock = new FakeClock(now)
        const entityManager = mockEntityManager()
        entityManager.query.mockResolvedValue([
            { id: "evt-1", topic: "order.paid", payload: { ok: true }, headers: { version: 2 } },
        ])

        const store = create({ entityManager, clock, schema: "commerce" })
        const rows = await store.readPending(10)

        expect(rows).toHaveLength(1)
        expect(rows[0]).toMatchObject({ id: "evt-1", topic: "order.paid", version: 2, occurredAt: now.toISOString() })
        await store.markSent(["evt-1"])
        expect(entityManager.query).toHaveBeenCalledTimes(2)
    })
})
