import { FakeClock, fakeTransaction, mock, mockEntityManager, type FakeTransaction } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { StreakService } from "@modules/domain/streak"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { AttemptProofAnnouncementService } from "./attempt-proof-announcement.service"
import { AttemptProofService } from "./attempt-proof.service"
import { AttemptErrorCode } from "./errors/attempt.error"
import { LessonIncidentScoreEntity } from "./persistence/entities/lesson-incident-score.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")

const build = async (existingScore: number | null = null, raised = 2) => {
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
            [LessonOutcomeLevelEntity, { affected: raised }],
        ],
    })
    const tx: FakeTransaction = fakeTransaction(em)
    const announcement = mock<AttemptProofAnnouncementService>()
    const streak = mock<StreakService>()
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptProofService,
            { provide: AttemptProofAnnouncementService, useValue: announcement },
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LOGGER, useValue: logger },
            { provide: StreakService, useValue: streak },
        ],
    }).compile()
    return { service: moduleRef.get(AttemptProofService), em, tx, announcement, streak, logger }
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

    it("announces a raised proof in its own transaction, so the career database learns of it", async () => {
        const { service, em, announcement } = await build(null)

        await service.recordMutationScore(record(85))

        const [manager, change] = announcement.announce.mock.calls[0] ?? []
        expect(change).toMatchObject({ lessonId: "demo-lesson" })
        expect(manager).not.toBe(em)
    })

    it("announces nothing when no outcome was raised", async () => {
        const { service, announcement } = await build(90, 0)

        await service.recordMutationScore(record(85))

        expect(announcement.announce).not.toHaveBeenCalled()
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

describe("AttemptProofService streak of a handled incident", () => {
    const record = (mutationScore: number) => ({ learnerId: LEARNER, lessonId: "demo-lesson", mutationScore })

    it("counts a handled incident once per incident, after the score is stored", async () => {
        const { service, streak, tx } = await build(null)
        streak.recordStreakAction.mockImplementation(() => {
            expect(tx.commits).toBe(1)
            return Promise.resolve({ counted: true, day: "2026-11-08" })
        })

        await service.recordMutationScore(record(85))

        expect(streak.recordStreakAction).toHaveBeenCalledTimes(1)
        expect(streak.recordStreakAction).toHaveBeenCalledWith(LEARNER, "incidents", "graded-attempt", {
            actionId: "incident:demo-lesson",
            sourceRef: "demo-lesson",
        })
    })

    it.each([
        ["a first score below the threshold", null],
        ["a weak rerun after a passing run", 90],
    ])("counts nothing for %s", async (_name, existing) => {
        const { service, streak } = await build(existing)

        await service.recordMutationScore(record(40))

        expect(streak.recordStreakAction).not.toHaveBeenCalled()
    })

    it("keeps the score and the proof when the streak fails", async () => {
        const { service, streak, tx, logger } = await build(null)
        const failure = new Error("streak down")
        streak.recordStreakAction.mockRejectedValue(failure)

        await expect(service.recordMutationScore(record(85))).resolves.toBe(2)

        expect(tx.commits).toBe(1)
        expect(logger.error).toHaveBeenCalledWith("attempt.after_incident_failed", failure, { lessonId: "demo-lesson" })
    })
})
