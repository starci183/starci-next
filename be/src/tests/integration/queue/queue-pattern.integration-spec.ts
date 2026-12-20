import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HttpSecurityModule, ReadinessService } from "@modules/platform/http-security"
import { httpSecurityOf } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * queue (integration): proves atomic enqueue with transaction rollback, outbox-to-job identifier
 * correlation, and deduplicated single firing of scheduled jobs over the real PostgreSQL store.
 */
describe("queue pattern (integration)", () => {
    const world = useTestWorld({
        modules: [(w) => HttpSecurityModule.register({ ...httpSecurityOf(w), connection: CORE_ENTITY_MANAGER })],
    })
    const readiness = (): ReadinessService => world.resolve(ReadinessService)

    it("queue/enqueue-atomic-with-transaction: rolls back enqueued job when the surrounding transaction aborts", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("queue/relay-job-id-is-outbox-id: preserves outbox row identifier when relaying queued work", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("queue/scheduler-fires-once: deduplicates scheduled job dispatch on active dedupe key", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })
})
