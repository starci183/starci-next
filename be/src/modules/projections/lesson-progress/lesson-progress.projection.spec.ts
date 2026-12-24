import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mockEntityManager } from "@starci/jest-preset"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonProgressProjection } from "./lesson-progress.projection"
import { LessonProgressProjectionEntity } from "./lesson-progress.projection-entity"

const NOW = new Date("2026-12-24T10:00:00.000Z")
const LEARNER = "11111111-1111-4111-8111-111111111111"
const EVENT_ID = "22222222-2222-4222-8222-222222222222"

const rowOf = (outcomeId: string, proved: number): LessonProgressProjectionEntity =>
    Object.assign(new LessonProgressProjectionEntity(), {
        learnerId: LEARNER,
        lessonId: "outbox",
        outcomeId,
        proved,
        sourceEventId: EVENT_ID,
        updatedAt: NOW,
    })

const build = async (held: ReadonlyArray<LessonProgressProjectionEntity>) => {
    const em = mockEntityManager({
        find: [LessonProgressProjectionEntity, [...held]],
        upsert: [LessonProgressProjectionEntity, {}],
    })
    em.query.mockResolvedValue([{ hashtextextended: "1" }])
    fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            LessonProgressProjection,
            { provide: CAREER_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { projection: moduleRef.get(LessonProgressProjection), em }
}

const factOf = (outcomes: ReadonlyArray<readonly [string, number]>) => ({
    learnerId: LEARNER,
    lessonId: "outbox",
    outcomes: outcomes.map(([id, proved]) => ({ id, proved })),
    sourceEventId: EVENT_ID,
})

describe("LessonProgressProjection recomputeProgress", () => {
    it("stores only what the event raises", async () => {
        const { projection, em } = await build([rowOf("o1", 2)])

        await projection.recomputeProgress(
            factOf([
                ["o1", 2],
                ["o2", 2],
            ]),
        )

        expect(em.upsert).toHaveBeenCalledWith(
            LessonProgressProjectionEntity,
            [
                {
                    learnerId: LEARNER,
                    lessonId: "outbox",
                    outcomeId: "o2",
                    proved: 2,
                    sourceEventId: EVENT_ID,
                    updatedAt: NOW,
                },
            ],
            ["learnerId", "lessonId", "outcomeId"],
        )
    })

    it("never lowers a proof when an older event arrives late", async () => {
        const { projection, em } = await build([rowOf("o1", 2)])

        await projection.recomputeProgress(factOf([["o1", 1]]))

        expect(em.upsert).not.toHaveBeenCalled()
    })
})

describe("LessonProgressProjection getProgress", () => {
    it("answers the proved outcomes", async () => {
        const { projection } = await build([rowOf("o1", 2)])

        await expect(projection.getProgress({ learnerId: LEARNER, lessonId: "outbox" })).resolves.toEqual({
            outcomes: [{ id: "o1", proved: 2 }],
        })
    })
})
