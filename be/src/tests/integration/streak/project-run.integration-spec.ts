import { fakeIds } from "@starci/jest-preset"
import { BusStreakClient } from "@modules/domain/project"
import { StreakService } from "@modules/domain/streak"
import { drainRunsOf, projectStreakWorld } from "../../world/project-streak-world.options"
import { storedStreakActionsOf, streaksOf } from "../../world/streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * The streak of a project run (integration): an accepted run leaves the career outbox, the reactor of learning-worker takes it and
 * the real streak stores it, over the real database. A run delivered twice and two runs of one day are one day.
 */
describe("the streak of an accepted project run (integration)", () => {
    const { transport, modules } = projectStreakWorld()
    const world = useTestWorld({ modules })
    const ids = fakeIds("57ea0003")
    const accept = (learnerId: string, ref: string): Promise<void> =>
        world.resolve(BusStreakClient).recordAction({ learnerId, kind: "project-run", ref })
    const relay = (): Promise<number> => drainRunsOf(world)

    it("counts the day once, however often the run is told or delivered", async () => {
        const learner = ids.next()

        await accept(learner, `ci:${learner}:run-1`)
        await relay()
        await accept(learner, `ci:${learner}:run-1`)
        await relay()
        await transport.redeliver()

        expect(await storedStreakActionsOf(world.db.primary, learner)).toEqual([
            expect.objectContaining({ action_id: `ci:${learner}:run-1`, shard: "projects", kind: "project-run" }),
        ])
        expect(await streaksOf(world).summary(learner)).toMatchObject({
            current: 1,
            todayCounted: true,
            todayShards: ["projects"],
        })
    })

    it("keeps two runs of one day as two actions of one streak day", async () => {
        const learner = ids.next()

        await accept(learner, `ci:${learner}:run-1`)
        await accept(learner, `probe:${learner}-2`)
        await relay()

        expect(await storedStreakActionsOf(world.db.primary, learner)).toHaveLength(2)
        const summary = await streaksOf(world).summary(learner)
        expect(summary).toMatchObject({ current: 1, longest: 1 })
        expect(summary.week.activeDays).toBe(1)
    })

    it("does not fail the run when the streak is down, and counts it when the event comes again", async () => {
        const learner = ids.next()
        const down = jest
            .spyOn(world.resolve(StreakService), "recordStreakAction")
            .mockRejectedValueOnce(new Error("streak down"))

        await expect(accept(learner, `ci:${learner}:run-1`)).resolves.toBeUndefined()
        await expect(relay()).rejects.toMatchObject({ name: "BusError" })
        expect(await storedStreakActionsOf(world.db.primary, learner)).toEqual([])

        await transport.redeliver()
        down.mockRestore()

        expect(await storedStreakActionsOf(world.db.primary, learner)).toHaveLength(1)
    })
})
