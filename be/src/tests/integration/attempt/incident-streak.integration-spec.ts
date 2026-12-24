import { fakeIds } from "@starci/jest-preset"
import { StreakService } from "@modules/domain/streak"
import { incidentProofsOf, incidentStreakModules } from "../../world/incident-streak-world.options"
import { storedStreakActionsOf } from "../../world/streak-world.options"
import { useTestWorld } from "../../world/use-test-world"

/**
 * The streak of a handled incident (integration): the mutation score that proves the incident handled counts the day, over the
 * real database. The same incident told twice is one action, and a streak that fails never undoes the score.
 */
describe("the streak of a handled incident (integration)", () => {
    const world = useTestWorld({ modules: incidentStreakModules })
    const ids = fakeIds("57ea0004")
    const proof = () => incidentProofsOf(world)

    it("counts a handled incident once and an unhandled one never", async () => {
        const learnerId = ids.next()

        await proof().recordMutationScore({ learnerId, lessonId: "demo-lesson", mutationScore: 40 })
        expect(await storedStreakActionsOf(world.db.primary, learnerId)).toEqual([])

        await proof().recordMutationScore({ learnerId, lessonId: "demo-lesson", mutationScore: 85 })
        await proof().recordMutationScore({ learnerId, lessonId: "demo-lesson", mutationScore: 90 })

        expect(await storedStreakActionsOf(world.db.primary, learnerId)).toEqual([
            expect.objectContaining({
                action_id: "incident:demo-lesson",
                shard: "incidents",
                kind: "graded-attempt",
            }),
        ])
        expect(await world.resolve(StreakService).summary(learnerId)).toMatchObject({
            current: 1,
            todayCounted: true,
            todayShards: ["incidents"],
        })
    })

    it("keeps the score when the streak is down, and counts when the incident is told again", async () => {
        const learnerId = ids.next()
        const down = jest
            .spyOn(world.resolve(StreakService), "recordStreakAction")
            .mockRejectedValueOnce(new Error("streak down"))

        await expect(
            proof().recordMutationScore({ learnerId, lessonId: "demo-lesson", mutationScore: 85 }),
        ).resolves.toBe(2)
        expect(await storedStreakActionsOf(world.db.primary, learnerId)).toEqual([])

        await expect(
            proof().recordMutationScore({ learnerId, lessonId: "demo-lesson", mutationScore: 10 }),
        ).resolves.toBe(2)
        await proof().recordMutationScore({ learnerId, lessonId: "demo-lesson", mutationScore: 85 })
        down.mockRestore()

        expect(await storedStreakActionsOf(world.db.primary, learnerId)).toHaveLength(1)
    })
})
