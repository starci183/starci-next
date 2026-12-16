import { mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { AttemptOpenerService } from "./attempt-opener.service"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"

const build = async (rows: ReadonlyArray<LessonAttemptEntity>) => {
    const em = mockEntityManager()
    em.find.mockResolvedValue([...rows])
    const moduleRef = await Test.createTestingModule({
        providers: [AttemptOpenerService, { provide: CORE_ENTITY_MANAGER, useValue: em }],
    }).compile()
    return { service: moduleRef.get(AttemptOpenerService), em }
}

const gradedOpener = (lessonId: string, activityId: string, correct: boolean): LessonAttemptEntity =>
    Object.assign(new LessonAttemptEntity(), {
        lessonId,
        activityId,
        result: {
            isDiagnostic: false,
            correct,
            options: [],
            success: null,
            reachedStateId: null,
            criteria: [],
            score: correct ? 1 : 0,
            maxScore: 1,
        },
    })

describe("AttemptOpenerService", () => {
    it("computes before, after, solved and pass status per lesson", async () => {
        const { service } = await build([
            gradedOpener("l1", "opener.q1", false),
            gradedOpener("l1", "opener.q1", true),
            gradedOpener("l1", "opener.q2", true),
        ])

        const views = await service.scores({ learnerId: LEARNER, lessonIds: ["l1", "l2"] })

        expect(views[0]).toMatchObject({
            lessonId: "l1",
            answered: 2,
            firstCorrect: 1,
            latestCorrect: 2,
            solved: 2,
            isPassed: false,
        })
        expect(views[1]).toMatchObject({ lessonId: "l2", answered: 0, solved: 0, isPassed: false })
    })
})
