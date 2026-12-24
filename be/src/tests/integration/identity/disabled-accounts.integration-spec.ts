import { AccountDisabledAnnouncementService } from "@modules/domain/account-standing"
import { learnersOf } from "../../fixtures/builders/learner.builder"
import { appApiOf } from "../../world/app-api.client"
import type { GraphqlBody } from "../../world/attempt-doors.client"
import { disabledAccountWorld, type GuardedApi } from "../../world/disabled-account-world.options"
import { identityDoors } from "../../world/identity-doors.client"
import { disableIdentityAccount, enableIdentityAccount } from "../../world/persistence.sql"
import { drainRunsOf } from "../../world/project-streak-world.options"
import { ALLOWED_ORIGIN } from "../../world/test-apps.options"
import { useTestWorld } from "../../world/use-test-world"

/** One service and a question of its own that needs a session. */
const SERVICES: ReadonlyArray<readonly [GuardedApi, string]> = [
    ["commerce-api", "query { myPremium { isPremium } }"],
    ["learning-api", "query { streak { current } }"],
    ["career-api", "query { myExperience(input: {}) { hiringMinVerified } }"],
]

/**
 * A disabled account (integration): an operator disables it in the database, and what `cli account announce-disabled` runs tells it. The
 * news leaves through the identity outbox, reaches the service's own copy, and the real API refuses the token it admitted a moment before. The same
 * way back admits the account again.
 */
describe.each(SERVICES)("a disabled account at %s (integration)", (api, query) => {
    const { transport, modules } = disabledAccountWorld(api)
    const world = useTestWorld({ modules, apps: ["identity-api", api] })
    const nextLearner = learnersOf("d5")
    const announce = async (): Promise<number> => {
        await world.resolve(AccountDisabledAnnouncementService).announceAll()
        return drainRunsOf(world)
    }
    /** The code the API refuses the token with, or null when it answers. */
    const refusalOf = async (bearer: string): Promise<string | null> => {
        const answer = await appApiOf(world.apps[api], api).post<GraphqlBody<object>>(
            "/graphql",
            { query },
            { headers: { origin: ALLOWED_ORIGIN, authorization: bearer } },
        )
        const refused = answer.body.errors?.[0]?.extensions?.code
        if (refused === undefined) expect(answer.body.data).toBeTruthy()
        return refused ?? null
    }

    beforeEach(() => identityDoors(world).reset())

    it("refuses the still valid token once it was announced, and nobody else's", async () => {
        const disabled = await identityDoors(world).signInSession(nextLearner())
        const other = await identityDoors(world).signInSession(nextLearner())
        await disableIdentityAccount(world.db.primary, disabled.subject)
        expect(await refusalOf(disabled.bearer)).toBeNull()

        const sent = await announce()

        expect(sent).toBe(1)
        expect(await refusalOf(disabled.bearer)).toBe("IDENTITY_ACCOUNT_DISABLED")
        expect(await refusalOf(other.bearer)).toBeNull()
        expect(await announce()).toBe(0)
    })

    it("admits the account again once it is enabled, also when the old news arrives late", async () => {
        const learner = await identityDoors(world).signInSession(nextLearner())
        await disableIdentityAccount(world.db.primary, learner.subject)
        await announce()
        expect(await refusalOf(learner.bearer)).toBe("IDENTITY_ACCOUNT_DISABLED")
        await enableIdentityAccount(world.db.primary, learner.subject)

        await announce()

        expect(await refusalOf(learner.bearer)).toBeNull()
        await transport.redeliver()
        expect(await refusalOf(learner.bearer)).toBeNull()
    })
})
