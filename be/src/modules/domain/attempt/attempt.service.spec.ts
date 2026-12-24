import { FakeClock, fakeTransaction, mock, mockEntityManager, queueQueryBuilders, type FakeTransaction } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import {
    ATTEMPT_ID,
    LEARNER,
    WRITTEN_ANSWER,
    answerOf,
    attemptRowOf,
    coachGradeOf,
    resultOf,
    submitParamsOf,
    writtenParamsOf,
    writtenRowOf,
} from "@tests/fixtures/builders/attempt.builder"
import {
    exerciseActivityOf,
    explainActivityOf,
    retrievalActivityOf,
    simulationActivityOf,
} from "@tests/fixtures/builders/lesson.builder"
import { choiceFound, explainFound, foundOf, gradedWritten } from "@tests/fixtures/builders/attempt-stub.builder"
import { LessonContentService, type LessonActivity } from "@modules/domain/lesson"
import { StreakService } from "@modules/domain/streak"
import { CLOCK } from "@modules/platform/clock"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { TIMER, type Timer } from "@modules/platform/retry"
import { ATTEMPT_COACH, type AttemptCoach } from "./attempt-coach.port"
import { AttemptCompletionService } from "./attempt-completion.service"
import { AttemptFairUseService } from "./attempt-fair-use.service"
import type { AttemptServerActivity } from "./attempt.contracts"
import { AttemptLogEvent } from "./attempt.log-events"
import { AttemptService } from "./attempt.service"
import { AttemptError, AttemptErrorCode } from "./errors/attempt.error"
import type { AttemptRow } from "./persistence/attempt.rows"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"

const NOW = new Date("2026-11-08T10:00:00.000Z")
const UNAVAILABLE = AttemptErrorCode.CoachUnavailable

const toEntity = (row: AttemptRow): LessonAttemptEntity =>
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

interface BuildSetup {
    readonly found: AttemptServerActivity
    readonly inserted?: boolean
    readonly claimed?: boolean
    readonly updated?: boolean
    readonly findOneSequence?: ReadonlyArray<AttemptRow | null>
}

const build = async (setup: BuildSetup) => {
    const reads = (setup.findOneSequence ?? []).map(
        (row) => [LessonAttemptEntity, row === null ? null : toEntity(row)] as const,
    )
    const em = mockEntityManager({
        findOne: reads,
        find: [LessonOutcomeLevelEntity, []],
        update: [LessonAttemptEntity, { affected: setup.updated === false ? 0 : 1, raw: [], generatedMaps: [] }],
        upsert: [LessonOutcomeLevelEntity, { identifiers: [], raw: [], generatedMaps: [] }],
    })
    queueQueryBuilders(em, [
        { execute: { identifiers: [{ id: ATTEMPT_ID }], raw: setup.inserted === false ? [] : [{ id: ATTEMPT_ID }] } },
        { execute: { affected: setup.claimed === false ? 0 : 1 } },
    ])
    const tx: FakeTransaction = fakeTransaction(em)
    const fairUse = mock<AttemptFairUseService>()
    fairUse.isWithinDailyLimit.mockResolvedValue(true)
    const content = mock<LessonContentService>()
    content.activity.mockResolvedValue(setup.found)
    const coach = mock<AttemptCoach>()
    const cancel = jest.fn()
    const timer = mock<Timer>()
    timer.schedule.mockReturnValue(cancel)
    const logger = mock<Logger>()
    const streak = mock<StreakService>()
    const completion = mock<AttemptCompletionService>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptService,
            { provide: CORE_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(NOW) },
            { provide: TIMER, useValue: timer },
            { provide: LOGGER, useValue: logger },
            { provide: ATTEMPT_COACH, useValue: coach },
            { provide: AttemptFairUseService, useValue: fairUse },
            { provide: LessonContentService, useValue: content },
            { provide: StreakService, useValue: streak },
            { provide: AttemptCompletionService, useValue: completion },
        ],
    }).compile()
    return {
        service: moduleRef.get(AttemptService),
        em,
        tx,
        content,
        coach,
        timer,
        cancel,
        logger,
        fairUse,
        streak,
        completion,
    }
}

describe("AttemptService submit of a choice", () => {
    it("stores the answer graded with every explanation, raises the outcome and never calls the coach", async () => {
        const { service, em, tx, content, coach } = await build({
            found: choiceFound,
            findOneSequence: [attemptRowOf()],
        })

        expect(await service.submit(submitParamsOf())).toMatchObject({
            attemptId: ATTEMPT_ID,
            kind: "choice",
            phase: "predict",
            status: "graded",
        })
        expect(content.activity).toHaveBeenCalledWith({
            lessonId: "demo-lesson",
            version: "v1",
            activityId: "demo--predict",
            locale: "vi",
        })
        expect(em.upsert).toHaveBeenCalledWith(
            LessonOutcomeLevelEntity,
            [{ learnerId: LEARNER, lessonId: "demo-lesson", outcomeId: "demo--o1", understood: 2, proved: 0, updatedAt: NOW }],
            ["learnerId", "lessonId", "outcomeId"],
        )
        expect(tx.commits).toBe(1)
        expect(coach.grade).not.toHaveBeenCalled()
    })

    it("raises no outcome level for a wrong pick", async () => {
        const { service, em } = await build({
            found: choiceFound,
            findOneSequence: [attemptRowOf()],
        })

        await service.submit(submitParamsOf({ answer: answerOf({ optionId: "demo--predict--2" }) }))

        expect(em.upsert).toHaveBeenCalledWith(
            LessonOutcomeLevelEntity,
            [{ learnerId: LEARNER, lessonId: "demo-lesson", outcomeId: "demo--o1", understood: 0, proved: 0, updatedAt: NOW }],
            ["learnerId", "lessonId", "outcomeId"],
        )
    })
})

describe("AttemptService submit of a simulation", () => {
    const diagnostic: LessonActivity = { ...simulationActivityOf("vi"), isDiagnostic: true }

    it("validates the reported path, stores it graded and marks a diagnostic activity", async () => {
        const { service, em } = await build({
            found: foundOf(diagnostic, "explore"),
            findOneSequence: [attemptRowOf({ kind: "simulation", phase: "explore" })],
        })
        const actionIds = ["demo--explore--a1", "demo--explore--a2"]

        await service.submit(
            submitParamsOf({
                activityId: "demo--explore",
                answer: answerOf({ actionIds, reachedStateId: "demo--explore--s2", debrief: " because " }),
            }),
        )

        expect(em.upsert).toHaveBeenCalledWith(
            LessonOutcomeLevelEntity,
            [{ learnerId: LEARNER, lessonId: "demo-lesson", outcomeId: "demo--o1", understood: 0, proved: 0, updatedAt: NOW }],
            ["learnerId", "lessonId", "outcomeId"],
        )
    })
})

describe("AttemptService submit of a written answer", () => {
    it("saves first, takes it for grading, sends the coach the rubric and keeps the validated grade", async () => {
        const { service, coach, timer, cancel } = await build({
            found: explainFound,
            findOneSequence: [writtenRowOf(), writtenRowOf({ status: "grading" }), gradedWritten],
        })
        coach.grade.mockResolvedValue(coachGradeOf())

        const view = await service.submit(writtenParamsOf())

        expect(view).toMatchObject({ status: "graded", activityId: "demo--interview", isDiagnostic: true })
        const request = coach.grade.mock.calls[0]?.[0]
        expect(request).toMatchObject({
            requestId: ATTEMPT_ID,
            locale: "vi",
            prompt: "vi: Explain how a read model goes stale.",
            kind: "explain",
            answerText: WRITTEN_ANSWER,
            files: [],
            timeoutMs: 60000,
        })
        expect(request?.rubric.map((criterion) => criterion.id)).toEqual(["demo--interview--c1", "demo--interview--c2"])
        expect(timer.schedule).toHaveBeenCalledTimes(1)
        expect(cancel).toHaveBeenCalledTimes(1)
    })

    it("sends an exercise with its files and raises the outcome of a non-diagnostic grade", async () => {
        const files = [{ relativePath: "log.txt", content: "red then green" }]
        const exercise = writtenRowOf({ kind: "exercise", answer: answerOf({ text: "done", files }) })
        const { service, em, coach } = await build({
            found: foundOf(exerciseActivityOf("vi"), "apply"),
            findOneSequence: [
                exercise,
                { ...exercise, status: "grading" },
                { ...exercise, status: "graded", result: resultOf(), graded_at: NOW },
            ],
        })
        coach.grade.mockResolvedValue({
            criteria: [{ criterionId: "demo--practice--c1", level: 2, evidenceQuote: "red then green" }],
        })

        await service.submit(
            submitParamsOf({ activityId: "demo--practice", answer: answerOf({ text: "done", files }) }),
        )

        expect(coach.grade.mock.calls[0]?.[0]).toMatchObject({ kind: "exercise", answerText: "done", files })
        expect(em.upsert).toHaveBeenLastCalledWith(
            LessonOutcomeLevelEntity,
            [{ learnerId: LEARNER, lessonId: "demo-lesson", outcomeId: "demo--o2", understood: 2, proved: 0, updatedAt: NOW }],
            ["learnerId", "lessonId", "outcomeId"],
        )
    })
})

describe("AttemptService submit when the coach does not grade", () => {
    it.each([
        [new AttemptError({ code: AttemptErrorCode.CoachUnconfigured }), AttemptErrorCode.CoachUnconfigured],
        [new Error("provider down"), UNAVAILABLE],
    ])("keeps the answer and fails with a stable code when the coach fails with %p", async (cause, code) => {
        const { service, coach, logger, cancel } = await build({
            found: explainFound,
            findOneSequence: [
                writtenRowOf(),
                writtenRowOf({ status: "grading" }),
                writtenRowOf({ status: "failed", failure_code: code }),
            ],
        })
        coach.grade.mockRejectedValue(cause)

        const view = await service.submit(writtenParamsOf())

        expect(view).toMatchObject({ status: "failed", failureCode: code, result: null })
        expect(logger.error).toHaveBeenCalledWith(AttemptLogEvent.GradingFailed, cause, {
            attemptId: ATTEMPT_ID,
            activityId: "demo--interview",
            code,
        })
        expect(cancel).toHaveBeenCalledTimes(1)
    })

    it("fails with the invalid code when the grade does not fit the rubric", async () => {
        const { service, coach } = await build({
            found: explainFound,
            findOneSequence: [
                writtenRowOf(),
                writtenRowOf({ status: "grading" }),
                writtenRowOf({ status: "failed", failure_code: AttemptErrorCode.CoachInvalid }),
            ],
        })
        coach.grade.mockResolvedValue({ criteria: [] })

        await expect(service.submit(writtenParamsOf())).resolves.toMatchObject({
            status: "failed",
            failureCode: AttemptErrorCode.CoachInvalid,
        })
    })
})

describe("AttemptService submit when another run holds the attempt", () => {
    it("answers the attempt as it stands when another run took it for grading", async () => {
        const { service, coach } = await build({
            found: explainFound,
            claimed: false,
            findOneSequence: [writtenRowOf(), writtenRowOf({ status: "grading" })],
        })

        await expect(service.submit(writtenParamsOf())).resolves.toMatchObject({ status: "grading" })
        expect(coach.grade).not.toHaveBeenCalled()
    })

    it("fails with NotSaved when the attempt cannot be read back", async () => {
        const { service } = await build({
            found: explainFound,
            claimed: false,
            findOneSequence: [writtenRowOf(), null],
        })

        await expect(service.submit(writtenParamsOf())).rejects.toMatchObject({ code: AttemptErrorCode.NotSaved })
    })
})

describe("AttemptService submit that is refused before anything is stored", () => {
    it.each([
        ["a review activity", retrievalActivityOf("vi"), submitParamsOf({ activityId: "demo--review" })],
        ["a supported kind that sits in the review phase", explainActivityOf("vi"), writtenParamsOf()],
    ])("refuses %s before the access check", async (_name, activity, params) => {
        const { service, content } = await build({ found: foundOf(activity, "retrieval") })

        await expect(service.submit(params)).rejects.toMatchObject({ code: AttemptErrorCode.ActivityUnsupported })
        expect(content.requireAccess).not.toHaveBeenCalled()
    })

    it("asks the coach for nothing when Premium is required", async () => {
        const { service, em, content, coach } = await build({ found: foundOf(explainActivityOf("vi"), "reflect") })
        content.requireAccess.mockRejectedValue(new AttemptError({ code: AttemptErrorCode.NotFound }))

        await expect(service.submit(writtenParamsOf())).rejects.toMatchObject({ code: AttemptErrorCode.NotFound })

        expect(em.createQueryBuilder).not.toHaveBeenCalled()
        expect(coach.grade).not.toHaveBeenCalled()
    })
})

describe("AttemptService submit of a resend", () => {
    it("answers the stored graded attempt with no second attempt and no outcome write", async () => {
        const { service, em, coach } = await build({
            found: choiceFound,
            inserted: false,
            findOneSequence: [attemptRowOf()],
        })

        expect(await service.submit(submitParamsOf())).toMatchObject({ attemptId: ATTEMPT_ID, status: "graded" })
        expect(em.upsert).not.toHaveBeenCalled()
        expect(coach.grade).not.toHaveBeenCalled()
    })

    it("takes the answer for the same when the stored one has its keys in the order of a jsonb column", async () => {
        const { service } = await build({
            found: choiceFound,
            inserted: false,
            findOneSequence: [
                attemptRowOf({
                    answer: {
                        text: null,
                        files: null,
                        debrief: null,
                        optionId: "demo--predict--1",
                        actionIds: null,
                        reachedStateId: null,
                    },
                }),
            ],
        })

        expect(await service.submit(submitParamsOf())).toMatchObject({ attemptId: ATTEMPT_ID, status: "graded" })
    })

    it("refuses the same revision with another answer", async () => {
        const { service } = await build({
            found: choiceFound,
            inserted: false,
            findOneSequence: [attemptRowOf({ answer: answerOf({ optionId: "demo--predict--2" }) })],
        })

        await expect(service.submit(submitParamsOf())).rejects.toMatchObject({
            code: AttemptErrorCode.RevisionConflict,
        })
    })
})

describe("AttemptService fair use and producers", () => {
    it("fails with the limit code, keeps the answer, never calls the coach and tells nobody", async () => {
        const code = AttemptErrorCode.CoachLimitReached
        const { service, coach, fairUse, streak, completion } = await build({
            found: explainFound,
            findOneSequence: [
                writtenRowOf(),
                writtenRowOf({ status: "grading" }),
                writtenRowOf({ status: "failed", failure_code: code }),
            ],
        })
        fairUse.isWithinDailyLimit.mockResolvedValue(false)

        expect(await service.submit(writtenParamsOf())).toMatchObject({
            status: "failed",
            failureCode: "ATTEMPT_COACH_LIMIT_REACHED",
            result: null,
        })
        expect(fairUse.isWithinDailyLimit).toHaveBeenCalledWith(LEARNER)
        expect(coach.grade).not.toHaveBeenCalled()
        expect(streak.recordStreakAction).not.toHaveBeenCalled()
        expect(completion.complete).not.toHaveBeenCalled()
    })

    it("records one graded attempt for the streak and tells completion once a choice is stored graded", async () => {
        const { service, streak, completion } = await build({
            found: choiceFound,
            findOneSequence: [attemptRowOf()],
        })

        await service.submit(submitParamsOf())

        expect(streak.recordStreakAction).toHaveBeenCalledWith(LEARNER, "essentials", "graded-attempt", {
            actionId: `attempt:${ATTEMPT_ID}`,
            sourceRef: ATTEMPT_ID,
        })
        expect(completion.complete).toHaveBeenCalledWith(expect.objectContaining({ attempt_id: ATTEMPT_ID }))
    })
})
