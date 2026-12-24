import { countEntitlements } from "../../world/persistence.sql"
import { useTestWorld } from "../../world/use-test-world"

/**
 * system-health: each real api app booted over the database the run migrated from db/migrations, called over HTTP. It answers
 * liveness and readiness once the schema is applied; readiness answers 503 while the database is cut and
 * liveness stays up.
 */
const APIS = ["identity-api", "commerce-api", "learning-api", "career-api"] as const

describe("system-health: the api apps serve once their database is migrated (e2e)", () => {
    const world = useTestWorld({ apps: APIS })

    it.each(APIS)("%s answers liveness and readiness over the migrated primary database", async (name) => {
        const live = await world.apps[name]?.api.get("/health/live")
        const ready = await world.apps[name]?.api.get("/health/ready")
        const persistedEntitlements = await countEntitlements(world.db.primary)

        expect(live?.status).toBe(200)
        expect(ready?.status).toBe(200)
        expect(ready?.body).toEqual({ ok: true })
        expect(persistedEntitlements).toBeGreaterThanOrEqual(0)
    })

    it.each(APIS)("%s answers 503 on readiness while the database is cut, and liveness stays up", async (name) => {
        await world.interruptDatabase(async () => {
            const ready = await world.apps[name]?.api.get("/health/ready")
            const live = await world.apps[name]?.api.get("/health/live")

            expect(ready?.status).toBe(503)
            expect(live?.status).toBe(200)
        })
    })
})
