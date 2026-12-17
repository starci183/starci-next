import { mock, mockEntityManager } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import {
    ATTEMPT_ID,
    LEARNER,
    attemptRowOf,
    resultOf,
} from "@tests/fixtures/builders/attempt.builder"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LessonContentService, LessonReadService, type LessonOutline, type LessonView } from "@modules/domain/lesson"
import { ReviewScheduleService } from "@modules/domain/review"
import { AttemptReadService } from "./attempt-read.service"
import { AttemptError, AttemptErrorCode } from "./errors/attempt.error"
import type { AttemptRow } from "./persistence/attempt.rows"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonCompletionEntity } from "./persistence/entities/lesson-completion.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"
import { LessonSimulationProgressEntity } from "./persistence/entities/lesson-simulation-progress.entity"

/** A lesson with one outcome, a predict choice, an apply exercise and a reflect explain, all training that outcome. */
const OUTLINE: LessonOutline = {
    outcomeIds: ["demo--o1"],
    activities: [
        {
            id: "demo--predict",
            kind: "choice",
            phase: "predict",
            isDiagnostic: false,
            outcomeIds: ["demo--o1"],
            expectedEvidence: {},
        },
        {
            id: "demo--apply",
            kind: "exercise",
            phase: "apply",
            isDiagnostic: false,
            outcomeIds: ["demo--o1"],
            expectedEvidence: { c1: "names the key" },
        },
        {
            id: "demo--reflect",
            kind: "explain",
            phase: "reflect",
            isDiagnostic: false,
            outcomeIds: ["demo--o1"],
            expectedEvidence: {},
        },
    ],
}

const toAttemptEntity = (row: AttemptRow): LessonAttemptEntity =>
    Object.assign(new LessonAttemptEntity(), {
        attemptId: row.attempt_id,
        learnerId: row.learner_id,
        lessonId: row.lesson_id,
        lessonVersion: row.lesson_version,
        activityId: row.activity_id,
        revision: row.revision,
        kind: row.kind,
        phase: row.phase,
        locale: row.locale,
        isDiagnostic: row.is_diagnostic,
        answer: row.answer,
        status: row.status,
        result: row.result,
        failureCode: row.failure_code,
        submittedAt: row.submitted_at,
        gradedAt: row.graded_at,
    })

interface FixtureData {
    readonly attempt?: LessonAttemptEntity | null
    readonly attempts?: ReadonlyArray<LessonAttemptEntity>
    readonly outcomes?: ReadonlyArray<LessonOutcomeLevelEntity>
    readonly completion?: LessonCompletionEntity | null
    readonly simulations?: ReadonlyArray<LessonSimulationProgressEntity>
    readonly lessonFound?: boolean
}

const build = async (data: FixtureData = {}) => {
    const em = mockEntityManager()
    em.findOne.mockImplementation((entity) => {
        if (entity === LessonAttemptEntity) return Promise.resolve(data.attempt ?? null)
        if (entity === LessonCompletionEntity) return Promise.resolve(data.completion ?? null)
        return Promise.resolve(null)
    })
    em.find.mockImplementation((entity) => {
        if (entity === LessonOutcomeLevelEntity) return Promise.resolve([...(data.outcomes ?? [])])
        if (entity === LessonAttemptEntity) return Promise.resolve([...(data.attempts ?? [])])
        if (entity === LessonSimulationProgressEntity) return Promise.resolve([...(data.simulations ?? [])])
        return Promise.resolve([])
    })
    const lessons = mock<LessonReadService>()
    const content = mock<LessonContentService>()
    content.outline.mockResolvedValue(OUTLINE)
    const review = mock<ReviewScheduleService>()
    review.lessonSchedule.mockResolvedValue([{ activityId: "r1", afterDays: 1, dueOn: "2026-11-12", done: false }])
    if (data.lessonFound !== false) lessons.find.mockResolvedValue(mock<LessonView>({ version: "v1" }))
    else lessons.find.mockRejectedValue(new AttemptError({ code: AttemptErrorCode.NotFound }))
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptReadService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: LessonReadService, useValue: lessons },
            { provide: LessonContentService, useValue: content },
            { provide: ReviewScheduleService, useValue: review },
        ],
    }).compile()
    return { service: moduleRef.get(AttemptReadService), em, lessons, content, review }
}

describe("AttemptReadService find", () => {
    it("answers the attempt of the learner as a view, scoped to the learner", async () => {
        const { service } = await build({ attempt: toAttemptEntity(attemptRowOf()) })

        const view = await service.find({ learnerId: LEARNER, attemptId: ATTEMPT_ID })

        expect(view).toMatchObject({ attemptId: ATTEMPT_ID, status: "graded", activityId: "demo--predict" })
    })

    it("does not find an attempt of another learner or one that does not exist", async () => {
        const { service } = await build({ attempt: null })

        await expect(service.find({ learnerId: LEARNER, attemptId: ATTEMPT_ID })).rejects.toMatchObject({
            code: AttemptErrorCode.NotFound,
        })
    })
})

describe("AttemptReadService progress", () => {
    it("assembles the whole newest attempt of each activity, the phases and the outcomes, bounded", async () => {
        const { service } = await build({
            outcomes: [
                Object.assign(new LessonOutcomeLevelEntity(), { outcomeId: "demo--o1", understood: 2, proved: 0 }),
            ],
            attempts: [toAttemptEntity(attemptRowOf({ revision: 2 })), toAttemptEntity(attemptRowOf({ revision: 1 }))],
        })

        const view = await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(view).toMatchObject({
            lessonId: "demo-lesson",
            version: "v1",
            phase: "predict",
            completedAt: null,
            reviews: [],
            outcomes: [{ id: "demo--o1", understood: 2, proved: 0, state: "learning" }],
            attempts: { total: 2, activities: 1, graded: 1, failed: 0, pending: 0 },
            activities: [{ activityId: "demo--predict", latest: { attemptId: ATTEMPT_ID, status: "graded" } }],
        })
        expect(view.phases.map((phase) => `${phase.phase}:${phase.state}`)).toEqual([
            "challenge:done",
            "predict:done",
            "explore:open",
            "explain:open",
            "apply:open",
            "reflect:open",
        ])
    })

    it("marks the outcome mastered once apply and reflect are graded at 4 of 6 or more", async () => {
        const { service } = await build({
            attempts: [
                toAttemptEntity(
                    attemptRowOf({ activity_id: "demo--apply", phase: "apply", result: resultOf({ score: 4, maxScore: 6 }) }),
                ),
                toAttemptEntity(
                    attemptRowOf({
                        activity_id: "demo--reflect",
                        phase: "reflect",
                        result: resultOf({ score: 5, maxScore: 6 }),
                    }),
                ),
            ],
        })

        const view = await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(view.outcomes).toEqual([{ id: "demo--o1", understood: 0, proved: 0, state: "mastered" }])
    })
})

describe("AttemptReadService progress of a finished lesson", () => {
    it("reads the completion and the reviews it opened, and needs review when the end left the outcome unproved", async () => {
        const { service, review } = await build({
            completion: Object.assign(new LessonCompletionEntity(), {
                lessonVersion: "v1",
                completedAt: new Date("2026-11-11T08:00:00.000Z"),
            }),
            attempts: [
                toAttemptEntity(
                    attemptRowOf({ activity_id: "demo--apply", phase: "apply", result: resultOf({ score: 3, maxScore: 6 }) }),
                ),
            ],
        })

        const view = await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(view.completedAt).toBe("2026-11-11T08:00:00.000Z")
        expect(view.reviews).toEqual([{ activityId: "r1", afterDays: 1, dueOn: "2026-11-12", done: false }])
        expect(view.outcomes[0]?.state).toBe("needs-review")
        expect(review.lessonSchedule).toHaveBeenCalledWith(LEARNER, "demo-lesson")
    })

    it("lists no reviews when the review module is not present", async () => {
        const { service, review } = await build({
            completion: Object.assign(new LessonCompletionEntity(), {
                lessonVersion: "v1",
                completedAt: new Date("2026-11-11T08:00:00.000Z"),
            }),
        })
        review.lessonSchedule.mockReset()

        const view = await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(view.reviews).toEqual([])
    })
})

describe("AttemptReadService progress of the stored grades", () => {
    it("leaves the grade of an activity the outline does not hold as stored", async () => {
        const { service } = await build({
            attempts: [
                toAttemptEntity(
                    attemptRowOf({ activity_id: "demo--gone", phase: "apply", result: resultOf({ score: 1, maxScore: 2 }) }),
                ),
            ],
        })

        const view = await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(view.activities[0]?.latest.result?.score).toBe(1)
    })

    it("completes the note of a grade stored before notes with the expected evidence of the rubric", async () => {
        const legacy = {
            ...resultOf({ score: 1, maxScore: 2 }),
            criteria: [{ criterionId: "c1", criterion: "C", level: 1, evidenceQuote: "q", maxScore: 2 }],
        }
        const { service } = await build({
            attempts: [toAttemptEntity(attemptRowOf({ activity_id: "demo--apply", phase: "apply", result: legacy }))],
        })

        const view = await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(view.activities[0]?.latest.result?.criteria[0]?.missing).toBe("names the key")
    })

    it("reads the outline of the version of the newest attempt, in the asked locale", async () => {
        const { service, content } = await build({
            attempts: [toAttemptEntity(attemptRowOf({ lesson_version: "v7" }))],
        })

        await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson", locale: "en" })

        expect(content.outline).toHaveBeenCalledWith("demo-lesson", "v7", "en")
    })
})

describe("AttemptReadService progress of a lesson", () => {
    it("is not found for a lesson that is not live, and reads nothing", async () => {
        const { service, em } = await build({ lessonFound: false })

        await expect(service.progress({ learnerId: LEARNER, lessonId: "no-lesson" })).rejects.toMatchObject({
            code: AttemptErrorCode.NotFound,
        })
        expect(em.find).not.toHaveBeenCalled()
    })

    it("checks the lesson is live before it reads", async () => {
        const { service, lessons } = await build()

        await service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(lessons.find).toHaveBeenCalledWith({ id: "demo-lesson", locale: "vi", learnerId: LEARNER })
    })

    it("is empty before the first attempt, on the live version, with every outcome not started", async () => {
        const { service } = await build()

        await expect(service.progress({ learnerId: LEARNER, lessonId: "demo-lesson" })).resolves.toMatchObject({
            version: null,
            phase: "challenge",
            outcomes: [{ id: "demo--o1", understood: 0, proved: 0, state: "not-started" }],
            activities: [],
        })
    })
})
