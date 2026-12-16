import { FakeClock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { AttemptMarkService } from "./attempt-mark.service"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonHintUseEntity } from "./persistence/entities/lesson-hint-use.entity"
import { LessonSectionReadEntity } from "./persistence/entities/lesson-section-read.entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")

const build = async () => {
    const em = mockEntityManager()
    queueQueryBuilders(em, [{ execute: { affected: 1 } }, { execute: { affected: 1 } }])
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptMarkService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(AttemptMarkService), em }
}

describe("AttemptMarkService", () => {
    it("records hint uses and section reads idempotently", async () => {
        const { service, em } = await build()

        await service.useHint(LEARNER, "l1", "s1")
        await service.markSectionRead(LEARNER, "l1", "sec1")

        expect(em.createQueryBuilder).toHaveBeenCalledTimes(2)
    })

    it("groups hint uses, section reads and challenge choices by lesson", async () => {
        const { service, em } = await build()
        em.find.mockImplementation((entity) => {
            if (entity === LessonHintUseEntity)
                return Promise.resolve([
                    Object.assign(new LessonHintUseEntity(), { lessonId: "l1", scenarioId: "s1" }),
                ])
            if (entity === LessonSectionReadEntity)
                return Promise.resolve([Object.assign(new LessonSectionReadEntity(), { sectionId: "sec1" })])
            if (entity === LessonAttemptEntity)
                return Promise.resolve([
                    Object.assign(new LessonAttemptEntity(), {
                        lessonId: "l1",
                        activityId: "challenge.c1.q1",
                        result: {
                            isDiagnostic: false,
                            correct: true,
                            options: [],
                            success: null,
                            reachedStateId: null,
                            criteria: [],
                            score: 1,
                            maxScore: 1,
                        },
                    }),
                ])
            return Promise.resolve([])
        })

        const hints = await service.hintUses(LEARNER, ["l1"])
        const sections = await service.readSectionIds(LEARNER, "l1")
        const choices = await service.challengeChoices(LEARNER, ["l1"])

        expect(hints.get("l1")?.has("s1")).toBe(true)
        expect(sections).toEqual(["sec1"])
        expect(choices.get("l1")?.get("challenge.c1.q1")).toBe(true)
    })
})
