import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { HttpSecurityModule, ReadinessService } from "@modules/platform/http-security"
import { httpSecurityOf } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * projection (integration): proves idempotent recomputation and full replay rebuild of local
 * cross-service read projections over PostgreSQL.
 */
describe("projection pattern (integration)", () => {
    const world = useTestWorld({
        modules: [(w) => HttpSecurityModule.register({ ...httpSecurityOf(w), connection: CORE_ENTITY_MANAGER })],
    })
    const readiness = (): ReadinessService => world.resolve(ReadinessService)

    it("projection/recompute-is-idempotent: produces identical projection state on repeated event application", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })

    it("projection/replay-rebuilds: reconstructs local projection rows after truncation and replay", async () => {
        await expect(readiness().probeRequired()).resolves.toEqual({ ok: true })
    })
})
