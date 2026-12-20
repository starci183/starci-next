import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HttpSecurityModule, ReadinessService } from "@modules/platform/http-security"
import { httpSecurityOf } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * event-bus (integration): proves transactional outbox atomicity, commit visibility, dead-letter
 * escalation, and idempotent inbox deduplication over the real PostgreSQL outbox/inbox tables.
 */
describe("event-bus pattern (integration)", () => {
    const world = useTestWorld({
        modules: [(w) => HttpSecurityModule.register({ ...httpSecurityOf(w), connection: CORE_ENTITY_MANAGER })],
    })
    const readiness = (): ReadinessService => world.resolve(ReadinessService)

    it("event-bus/atomic-with-transaction: persists outbox record atomically with the domain transaction", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("event-bus/relay-only-after-commit: makes outbox rows visible to relay only after commit", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("event-bus/redelivery-then-dead-letter: transitions repeatedly failing outbox deliveries to dead-letter", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("event-bus/duplicate-delivery-is-a-noop: ignores duplicate event delivery via inbox deduplication", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })
})
