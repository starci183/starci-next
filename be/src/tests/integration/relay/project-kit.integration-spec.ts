import type { HttpResponse } from "@starci/test-world"
import { persistCareerPremium } from "../../fixtures/builders/career-premium.builder"
import { SECRET } from "../../fixtures/builders/lesson.builder"
import { WORLD_KIT, persistProjectKit, type KitFileRecord } from "../../fixtures/builders/project-kit.builder"
import { subjectOfBearer } from "../../world/identity-doors.client"
import { identityModules } from "../../world/identity-world.options"
import { relayContext } from "../../world/relay-device-stream.client"
import { ALLOWED_ORIGIN } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/** What the door answers: the kit, or the code of a refusal. */
interface KitBody {
    readonly code?: string
    readonly files?: ReadonlyArray<KitFileRecord>
    readonly defaultMilestone?: string | null
}

/**
 * The starter kit door of the real career-api app: a paired device whose learner has Premium reads the kit with its hashes;
 * nobody else reads any of it.
 */
describe("the project kit door (integration)", () => {
    const world = useTestWorld({ modules: identityModules, apps: ["identity-api", "career-api"] })
    const context = relayContext(world, "d7")
    const kitFor = (token?: string): Promise<HttpResponse<KitBody>> =>
        context.relay().get<KitBody>("/api/relay/projects/kit", {
            headers: { origin: ALLOWED_ORIGIN, ...(token === undefined ? {} : { authorization: `Bearer ${token}` }) },
        })

    beforeEach(() => persistProjectKit(context.primary()))

    it("refuses a caller without a device and a learner without Premium, and hands neither a file", async () => {
        const device = await context.paired()

        const nobody = await kitFor()
        const free = await kitFor(device.deviceToken)

        expect(nobody.status).toBe(401)
        expect(nobody.body.files).toBeUndefined()
        expect(free.status).toBe(403)
        expect(free.body.code).toBe("PROJECT_PREMIUM_REQUIRED")
        expect(free.body.files).toBeUndefined()
    })

    it("hands a learner with Premium the files and their sha256, and no other field of the stored records", async () => {
        const device = await context.paired()
        await persistCareerPremium(context.primary(), subjectOfBearer(device.bearer))

        const answer = await kitFor(device.deviceToken)

        expect(answer.status).toBe(200)
        expect(answer.body.files).toEqual(WORLD_KIT)
        expect(typeof answer.body.defaultMilestone).toBe("string")
        expect(JSON.stringify(answer.body)).not.toContain(SECRET)
    })
})
