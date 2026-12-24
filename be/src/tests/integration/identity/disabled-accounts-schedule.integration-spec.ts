import { learnersOf } from "../../fixtures/builders/learner.builder"
import { disabledAccountWorld } from "../../world/disabled-account-world.options"
import { GUARDED_APIS, refusalAt } from "../../world/guarded-api.client"
import { identityDoors } from "../../world/identity-doors.client"
import { disableIdentityAccount, disableIdentityAccountFor, enableIdentityAccount } from "../../world/persistence.sql"
import { drainRunsOf } from "../../world/project-streak-world.options"
import { runEnvironment } from "../../world/run-environment.options"
import { runScheduledJob } from "../../world/scheduled-job.client"
import { useTestWorld } from "../../world/use-test-world"

const JOB = "accounts-announce-disabled"
/** Long enough for the job and one refused request, short enough to wait for its end. */
const BAN_SECONDS = 8

/**
 * The way of a ban without anybody typing a command (integration): the job the stack declares runs in the real cli, identity-worker's relay
 * sends what it wrote, and the real API of the other service refuses the token.
 */
describe.each(GUARDED_APIS)("a ban on the schedule at %s (integration)", (api) => {
    const environment = runEnvironment()
    const { modules } = disabledAccountWorld(api)
    const world = useTestWorld({ modules: [...modules, environment.module], apps: ["identity-api", api] })
    const nextLearner = learnersOf("d6")
    /** One turn of the cluster's clock; answers how many events left. */
    const oneTurn = async (): Promise<number> => {
        await runScheduledJob(JOB, environment.current())
        return drainRunsOf(world)
    }
    const refusalOf = (bearer: string): Promise<string | null> => refusalAt(world.apps[api], api, bearer)

    beforeEach(() => identityDoors(world).reset())

    it("refuses the token once the job ran, and admits it again after the ban was lifted by hand", async () => {
        const learner = await identityDoors(world).signInSession(nextLearner())
        await disableIdentityAccount(world.db.primary, learner.subject)
        expect(await oneTurn()).toBe(1)
        expect(await refusalOf(learner.bearer)).toBe("IDENTITY_ACCOUNT_DISABLED")
        expect(await oneTurn()).toBe(0)

        await enableIdentityAccount(world.db.primary, learner.subject)

        expect(await oneTurn()).toBe(1)
        expect(await refusalOf(learner.bearer)).toBeNull()
    })

    it("admits the token again when the ban ends by time, without another run", async () => {
        const learner = await identityDoors(world).signInSession(nextLearner())
        await disableIdentityAccountFor(world.db.primary, learner.subject, BAN_SECONDS)
        await oneTurn()
        expect(await refusalOf(learner.bearer)).toBe("IDENTITY_ACCOUNT_DISABLED")

        await world.waitFor("the ban is over", async () => (await refusalOf(learner.bearer)) === null)

        expect(await refusalOf(learner.bearer)).toBeNull()
    })

    it("announces a ban once when two jobs run at the same time", async () => {
        // The news of the specs before is out of the way, so what is counted below is this ban alone.
        await oneTurn()
        const learner = await identityDoors(world).signInSession(nextLearner())
        await disableIdentityAccount(world.db.primary, learner.subject)

        await Promise.all([1, 2].map(() => runScheduledJob(JOB, environment.current())))

        expect(await drainRunsOf(world)).toBe(1)
        expect(await refusalOf(learner.bearer)).toBe("IDENTITY_ACCOUNT_DISABLED")
    })
})
