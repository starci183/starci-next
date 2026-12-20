import { FakeClock, fakeTransaction, mockEntityManager, type FakeTransaction } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { AttemptProofService } from "./attempt-proof.service"
import { AttemptErrorCode } from "./errors/attempt.error"
import { LessonIncidentScoreEntity } from "./persistence/entities/lesson-incident-score.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")

const build = async (existingScore: number | null = null) => {
    const existing =
        existingScore === null
            ? null
            : Object.assign(new LessonIncidentScoreEntity(), {
                  learnerId: LEARNER,
                  lessonId: "demo-lesson",
                  mutationScore: existingScore,
                  updatedAt: NOW,
              })
    const em = mockEntityManager({
        findOne: [LessonIncidentScoreEntity, existing],
        insert: [LessonIncidentScoreEntity, { identifiers: [{ learnerId: LEARNER, lessonId: "demo-lesson" }] }],
        update: [
            [LessonIncidentScoreEntity, { affected: 1 }],
            [LessonOutcomeLevelEntity, { affected: 2 }],
        ],
    })
    const tx: FakeTransaction = fakeTransaction(em)
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptProofService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(AttemptProofService), em, tx }
}

describe("AttemptProofService recordMutationScore", () => {
    const record = (mutationScore: number) => ({ learnerId: LEARNER, lessonId: "demo-lesson", mutationScore })

    it("proves the fully understood outcomes when the best score meets the threshold", async () => {
        const { service, em } = await build(null)

        expect(await service.recordMutationScore(record(85))).toBe(2)
        expect(em.insert).toHaveBeenCalledWith(LessonIncidentScoreEntity, {
            learnerId: LEARNER,
            lessonId: "demo-lesson",
            mutationScore: 85,
            updatedAt: NOW,
        })
        expect(em.update).toHaveBeenCalledWith(
            LessonOutcomeLevelEntity,
            expect.objectContaining({ learnerId: LEARNER, lessonId: "demo-lesson", understood: 2 }),
            { proved: 2, updatedAt: NOW },
        )
    })

    it("proves nothing below the threshold", async () => {
        const { service, em } = await build(null)

        expect(await service.recordMutationScore(record(79))).toBe(0)
        expect(em.update).not.toHaveBeenCalled()
    })

    it("keeps the best score: a weak rerun after a passing run still proves", async () => {
        const { service, em } = await build(90)

        expect(await service.recordMutationScore(record(10))).toBe(2)
        expect(em.insert).not.toHaveBeenCalled()
        expect(em.update).toHaveBeenCalledTimes(1)
    })

    it.each([-1, 101, 80.5, Number.NaN])("refuses the score %s", async (score) => {
        const { service, em } = await build(null)

        await expect(service.recordMutationScore(record(score))).rejects.toMatchObject({
            code: AttemptErrorCode.AnswerInvalid,
        })
        expect(em.findOne).not.toHaveBeenCalled()
    })
})
