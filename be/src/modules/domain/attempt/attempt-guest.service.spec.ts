import { mock, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { choiceActivityOf } from "@tests/fixtures/builders/lesson.builder"
import { LessonContentService } from "@modules/domain/lesson"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { AttemptGuestService } from "./attempt-guest.service"
import { AttemptService } from "./attempt.service"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"

const build = async (alreadyGraded: ReadonlyArray<string> = []) => {
    const em = mockEntityManager()
    em.find.mockResolvedValue(
        alreadyGraded.map((activityId) => Object.assign(new LessonAttemptEntity(), { activityId })),
    )
    const content = mock<LessonContentService>()
    content.activity.mockResolvedValue({
        activity: choiceActivityOf("en"),
        phase: "predict",
        isPremium: false,
        part: "1-essential",
    })
    const attempts = mock<AttemptService>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptGuestService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LessonContentService, useValue: content },
            { provide: AttemptService, useValue: attempts },
        ],
    }).compile()
    return { service: moduleRef.get(AttemptGuestService), em, content, attempts }
}

describe("AttemptGuestService", () => {
    it("grades a free choice activity for a guest without storing", async () => {
        const { service } = await build()

        const result = await service.grade({
            lessonId: "demo-lesson",
            version: "v1",
            activityId: "demo--predict",
            optionId: "demo--predict--1",
            locale: "en",
        })

        expect(result.correct).toBe(true)
    })

    it("claims ungraded answers and skips already graded ones", async () => {
        const { service, attempts } = await build(["a1"])

        const view = await service.claim(LEARNER, [
            { lessonId: "l1", version: "v1", activityId: "a1", optionId: "o1", locale: "en" },
            { lessonId: "l1", version: "v1", activityId: "a2", optionId: "o2", locale: "en" },
        ])

        expect(view).toEqual({ claimed: 1, skipped: 1 })
        expect(attempts.submit).toHaveBeenCalledTimes(1)
    })
})
