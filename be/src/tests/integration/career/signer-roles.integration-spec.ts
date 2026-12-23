import { TestWorldError, TestWorldErrorCode, type TestApi } from "@starci/test-world"
import { learnersOf } from "../../fixtures/builders/learner.builder"
import { identityDoors } from "../../world/identity-doors.client"
import { identityModules } from "../../world/identity-world.options"
import { disableIdentityAccount, grantReviewerRole } from "../../world/persistence.sql"
import { ALLOWED_ORIGIN } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

interface QueueBody {
    readonly role: string
}

interface QueueData {
    readonly reviewQueue?: QueueBody
}

interface RefusalExtensions {
    readonly code: string
}

interface RefusalEntry {
    readonly extensions: RefusalExtensions
}

interface QueueAnswer {
    readonly data?: QueueData | null
    readonly errors?: ReadonlyArray<RefusalEntry>
}

const QUEUE = `query Queue($input: ReviewQueueInput!) { reviewQueue(input: $input) { role } }`

/**
 * The signer doors of the real career-api app beside the real identity-api app: the role is the one the account holds in identity
 * at that moment, read over the wire, and no token has to be issued again.
 */
describe("career signer roles (integration)", () => {
    const world = useTestWorld({ modules: identityModules, apps: ["identity-api", "career-api"] })
    const doors = () => identityDoors(world)
    const nextLearner = learnersOf("c9")
    const careerApi = (): TestApi => {
        const app = world.apps["career-api"]
        if (app === undefined)
            throw new TestWorldError({
                code: TestWorldErrorCode.NotDeclared,
                params: { detail: "the signer world boots the career-api app" },
            })
        return app.api
    }
    const queueFor = async (authorization: string): Promise<QueueAnswer> =>
        (
            await careerApi().post<QueueAnswer>(
                "/graphql/career",
                { query: QUEUE, variables: { input: { tab: "pending" } } },
                { headers: { origin: ALLOWED_ORIGIN, authorization } },
            )
        ).body

    beforeEach(() => doors().reset())

    it("opens the queue to a reviewer from the request after the role is given, with the token they already hold", async () => {
        const signedIn = await doors().signInSession(nextLearner())

        const before = await queueFor(signedIn.bearer)
        await grantReviewerRole(world.db.primary, signedIn.subject)
        const after = await queueFor(signedIn.bearer)

        expect(before.errors?.[0]?.extensions.code).toBe("CAREER_REVIEW_FORBIDDEN")
        expect(after.errors).toBeUndefined()
        expect(after.data?.reviewQueue?.role).toBe("REVIEWER")
    })

    it("refuses a reviewer whose account was disabled, even with a token that is still valid", async () => {
        const signedIn = await doors().signInSession(nextLearner())
        await grantReviewerRole(world.db.primary, signedIn.subject)
        await disableIdentityAccount(world.db.primary, signedIn.subject)

        const answer = await queueFor(signedIn.bearer)

        expect(answer.errors?.[0]?.extensions.code).toBe("IDENTITY_ACCOUNT_DISABLED")
    })
})
