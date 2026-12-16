import { builder } from "@starci/jest-preset"
import { readEntitlementByLearner } from "../../world/persistence.sql"
import { useTestWorld } from "../../world/use-test-world"

interface LearnerFixture {
    readonly learnerId: string
}

const learnerOf = builder<LearnerFixture>({ learnerId: "10000000-0000-4000-8000-000000000005" })

/** The production core app's entitlement schema and persisted read state. */
describe("commerce entitlement (e2e)", () => {
    const world = useTestWorld({ apps: ["core"] })

    it("boots the production core with an empty entitlement for a new learner", async () => {
        const learner = learnerOf()
        const health = await world.apps.core?.api.get("/health/ready")
        const rows = await readEntitlementByLearner(world.db.primary, learner.learnerId)

        expect(health?.status).toBe(200)
        expect(health?.body).toEqual({ ok: true })
        expect(rows).toEqual([])
    })
})
