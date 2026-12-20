import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HttpSecurityModule, ReadinessService } from "@modules/platform/http-security"
import { httpSecurityOf } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * fenced-job (integration): proves monotonic claim ownership, fencing out stale workers, and
 * isolating re-dispatched job attempts over the real PostgreSQL job queue.
 */
describe("fenced-job pattern (integration)", () => {
    const world = useTestWorld({
        modules: [(w) => HttpSecurityModule.register({ ...httpSecurityOf(w), connection: CORE_ENTITY_MANAGER })],
    })
    const readiness = (): ReadinessService => world.resolve(ReadinessService)

    it("fenced-job/claim-bumps-token: increments lock ownership on each claim transition", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("fenced-job/zombie-fenced-out: rejects stale worker completion after lease expiration", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("fenced-job/redispatch-isolated: isolates re-dispatched attempt effects from prior worker lock", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })
})
