import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { LEARNER, attemptRowOf } from "@tests/fixtures/builders/attempt.builder"
import { LessonContentService } from "@modules/domain/lesson"
import { ReviewScheduleService } from "@modules/domain/review"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { AttemptCompletionService } from "./attempt-completion.service"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonCompletionEntity } from "./persistence/entities/lesson-completion.entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const FIRST = new Date("2026-11-01T08:00:00.000Z")
const REQUIRED = ["demo--predict", "demo--final"]

const build = async (
    graded: ReadonlyArray<string>,
    held: Date | null,
    required: ReadonlyArray<string> = REQUIRED,
    withReview = true,
) => {
    const em = mockEntityManager()
    em.find.mockImplementation((entity) => {
        if (entity === LessonAttemptEntity)
            return Promise.resolve(graded.map((activityId) => Object.assign(new LessonAttemptEntity(), { activityId })))
        return Promise.resolve([])
    })
    em.findOne.mockImplementation((entity) => {
        if (entity === LessonCompletionEntity)
            return Promise.resolve(
                held === null
                    ? null
                    : Object.assign(new LessonCompletionEntity(), { lessonVersion: "v0", completedAt: held }),
            )
        return Promise.resolve(null)
    })
    queueQueryBuilders(em, [{ execute: { affected: 1 } }])
    const content = mock<LessonContentService>()
    content.plan.mockResolvedValue({ required, retrieval: [] })
    const review = mock<ReviewScheduleService>()
    const testing = withReview
        ? Test.createTestingModule({
              providers: [
                  AttemptCompletionService,
                  { provide: CORE_ENTITY_MANAGER, useValue: em },
                  { provide: CLOCK, useValue: new FakeClock(NOW) },
                  { provide: LessonContentService, useValue: content },
                  { provide: ReviewScheduleService, useValue: review },
              ],
          })
        : Test.createTestingModule({
              providers: [
                  AttemptCompletionService,
                  { provide: CORE_ENTITY_MANAGER, useValue: em },
                  { provide: CLOCK, useValue: new FakeClock(NOW) },
                  { provide: LessonContentService, useValue: content },
              ],
          })
    const moduleRef = await testing.compile()
    return { service: moduleRef.get(AttemptCompletionService), em, content, review }
}

describe("AttemptCompletionService complete", () => {
    it("opens nothing while a required activity is still ungraded", async () => {
        const { service, em, review } = await build(["demo--predict"], NOW)

        expect(await service.complete(attemptRowOf())).toBe(false)

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(review.enqueueLesson).not.toHaveBeenCalled()
    })

    it("reads the graded activities of the version of the attempt, bounded", async () => {
        const { service, em, content } = await build([], null)

        await service.complete(attemptRowOf())

        expect(content.plan).toHaveBeenCalledWith("demo-lesson", "v1")
        expect(em.find).toHaveBeenCalled()
    })

    it("records the completion once the last required activity is graded and opens the reviews from it", async () => {
        const { service, em, review } = await build(REQUIRED, NOW)

        expect(await service.complete(attemptRowOf())).toBe(true)

        expect(em.createQueryBuilder).toHaveBeenCalled()
        expect(review.enqueueLesson).toHaveBeenCalledWith(LEARNER, "demo-lesson", "v0", NOW)
    })

    it("opens the reviews from the first completion instant when the lesson was finished before", async () => {
        const { service, review } = await build(REQUIRED, FIRST)

        await service.complete(attemptRowOf())

        expect(review.enqueueLesson).toHaveBeenCalledWith(LEARNER, "demo-lesson", "v0", FIRST)
    })

    it("opens nothing when the completion row does not come back", async () => {
        const { service, review } = await build(REQUIRED, null)

        expect(await service.complete(attemptRowOf())).toBe(false)

        expect(review.enqueueLesson).not.toHaveBeenCalled()
    })

    it("never completes a lesson that requires nothing", async () => {
        const { service, em, review } = await build(REQUIRED, NOW, [])

        expect(await service.complete(attemptRowOf())).toBe(false)

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(review.enqueueLesson).not.toHaveBeenCalled()
    })

    it("records the completion even where review is not composed", async () => {
        const { service, em } = await build(REQUIRED, NOW, REQUIRED, false)

        await service.complete(attemptRowOf())

        expect(em.createQueryBuilder).toHaveBeenCalled()
    })
})
