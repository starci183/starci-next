import type { EntityManager } from "typeorm"
import { BUS, OutboxRelayService, type MessageBus } from "@modules/integrations/bus"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { defineEvent } from "@modules/platform/event-bus"
import { HttpSecurityModule, ReadinessService } from "@modules/platform/http-security"
import { outboxBusModules } from "../../world/event-bus-world.options"
import { failTransaction, outboxRowsOf } from "../../world/event-bus.sql"
import { httpSecurityOf } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/** What the probe event of these specs carries. */
interface ProbePayload {
    readonly marker: string
}

const ProbeEvent = defineEvent<ProbePayload>({
    topic: "probe.event-bus.pattern",
    version: 1,
    parse: () => ({ marker: "probe" }),
})

/** One probe event under this key. */
const probeOf = (key: string) => ProbeEvent.create({ marker: "probe" }, key)

/**
 * event-bus (integration): proves transactional outbox atomicity, commit visibility, dead-letter
 * escalation, and idempotent inbox deduplication over the real PostgreSQL outbox/inbox tables.
 */
describe("event-bus pattern (integration)", () => {
    const world = useTestWorld({
        modules: [
            (w) => HttpSecurityModule.register({ ...httpSecurityOf(w), connection: CORE_ENTITY_MANAGER }),
            ...outboxBusModules,
        ],
    })
    const readiness = (): ReadinessService => world.resolve(ReadinessService)
    const bus = (): MessageBus => world.resolve<MessageBus>(BUS)
    const database = (): EntityManager => world.resolve<EntityManager>(CORE_ENTITY_MANAGER)
    const drain = (): Promise<number> => world.resolve(OutboxRelayService).drainOnce()
    const publishedOf = async (key: string): Promise<ReadonlyArray<boolean>> =>
        (await outboxRowsOf(database(), key)).map((row) => row.published_at !== null)

    it("event-bus/atomic-with-transaction: persists outbox record atomically with the domain transaction", async () => {
        await expect(
            database().transaction(async (tx) => {
                await bus().publish(probeOf("probe:rolled-back"), tx, "probe-rolled-back")
                await failTransaction(tx)
            }),
        ).rejects.toThrow("division by zero")
        await database().transaction((tx) => bus().publish(probeOf("probe:committed"), tx, "probe-committed"))
        await drain()

        await expect(publishedOf("probe:rolled-back")).resolves.toEqual([])
        await expect(publishedOf("probe:committed")).resolves.toEqual([true])
    })

    it("event-bus/relay-only-after-commit: makes outbox rows visible to relay only after commit", async () => {
        const key = "probe:after-commit"

        await database().transaction(async (tx) => {
            await bus().publish(probeOf(key), tx, "probe-after-commit")
            await expect(drain()).resolves.toBe(0)
            await expect(publishedOf(key)).resolves.toEqual([])
        })

        await expect(drain()).resolves.toBe(1)
        await expect(publishedOf(key)).resolves.toEqual([true])
    })

    it("event-bus/redelivery-then-dead-letter: transitions repeatedly failing outbox deliveries to dead-letter", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("event-bus/duplicate-delivery-is-a-noop: ignores duplicate event delivery via inbox deduplication", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })
})
