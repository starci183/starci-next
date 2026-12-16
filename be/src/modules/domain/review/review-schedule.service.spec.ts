import { FakeClock, mock, mockEntityManager, queueQueryBuilders } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import { REVIEW_LEARNER } from "@tests/fixtures/builders/review.builder"
import { LessonContentService } from "@modules/domain/lesson"
import type { LessonPlan } from "@modules/domain/lesson"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { ReviewStateEntity } from "./persistence/entities/review-state.entity"
import { ReviewScheduleService } from "./review-schedule.service"

const NOW = new Date("2026-11-08T03:00:00.000Z")

const PLAN: LessonPlan = {
    required: ["a1", "a2"],
    retrieval: [
        { activityId: "r1", afterDays: 1 },
        { activityId: "r7", afterDays: 7 },
        { activityId: "r21", afterDays: 21 },
    ],
}

const build = async (plan: LessonPlan, created = true) => {
    const content = mock<LessonContentService>()
    content.plan.mockResolvedValue(plan)
    const em = mockEntityManager()
    const insertAnswer = { execute: { raw: created ? [{ item_id: "x" }] : [] } }
    queueQueryBuilders(em, [insertAnswer, insertAnswer, insertAnswer])
    const moduleRef = await Test.createTestingModule({
        providers: [
            ReviewScheduleService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: LessonContentService, useValue: content },
        ],
    }).compile()
    return { service: moduleRef.get(ReviewScheduleService), em }
}

describe("ReviewScheduleService enqueueLesson", () => {
    it("gives the learner one retrieval item per authored day, due that many days after the completion day", async () => {
        const { service, em } = await build(PLAN)

        const count = await service.enqueueLesson(
            REVIEW_LEARNER,
            "demo-lesson",
            "v1",
            new Date("2026-11-08T20:00:00.000Z"),
        )

        expect(count).toBe(3)
        expect(em.createQueryBuilder).toHaveBeenCalledTimes(3)
    })

    it("counts nothing for items the learner already holds", async () => {
        const { service } = await build(PLAN, false)

        await expect(service.enqueueLesson(REVIEW_LEARNER, "demo-lesson", "v1", NOW)).resolves.toBe(0)
    })
})

describe("ReviewScheduleService onActivityGraded", () => {
    it("schedules the retrieval items once every required activity is graded", async () => {
        const { service, em } = await build(PLAN)

        await expect(
            service.onActivityGraded(REVIEW_LEARNER, "demo-lesson", "v1", ["a1", "a2", "extra"]),
        ).resolves.toBe(true)

        expect(em.createQueryBuilder).toHaveBeenCalledTimes(3)
    })

    it("schedules nothing while an activity is still ungraded", async () => {
        const { service, em } = await build(PLAN)

        await expect(service.onActivityGraded(REVIEW_LEARNER, "demo-lesson", "v1", ["a1"])).resolves.toBe(false)

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
    })

    it("does not enqueue anything for a lesson that has no retrieval items", async () => {
        const { service, em } = await build({ required: ["a1"], retrieval: [] })

        await expect(service.onActivityGraded(REVIEW_LEARNER, "demo-lesson", "v1", ["a1"])).resolves.toBe(false)

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
    })
})

describe("ReviewScheduleService lessonSchedule", () => {
    it("lists the reviews a lesson opened for the learner, soonest first, with whether each is done", async () => {
        const { service, em } = await build(PLAN)
        em.find.mockResolvedValueOnce([
            Object.assign(new ReviewStateEntity(), {
                activityId: "r1",
                afterDays: 1,
                dueOn: "2026-11-09",
                status: "done",
            }),
            Object.assign(new ReviewStateEntity(), {
                activityId: "r7",
                afterDays: 7,
                dueOn: "2026-11-15",
                status: "learning",
            }),
        ])

        const slots = await service.lessonSchedule(REVIEW_LEARNER, "demo-lesson")

        expect(slots).toEqual([
            { activityId: "r1", afterDays: 1, dueOn: "2026-11-09", done: true },
            { activityId: "r7", afterDays: 7, dueOn: "2026-11-15", done: false },
        ])
    })
})
