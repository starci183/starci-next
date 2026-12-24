import { isDeepStrictEqual } from "node:util"
import { Injectable, Optional } from "@nestjs/common"
import { In, type EntityManager } from "typeorm"
import { LessonContentService, type LessonActivity, type LessonPhase } from "@modules/domain/lesson"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { StreakService } from "@modules/domain/streak"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { ok, refused, type Outcome } from "@modules/platform/primitives"
import { InjectTimer, type Timer } from "@modules/platform/retry"
import { InjectAttemptCoach, type AttemptCoach } from "./attempt-coach.port"
import { AttemptCompletionService } from "./attempt-completion.service"
import { AttemptFairUseService } from "./attempt-fair-use.service"
import { attemptKindOf, attemptPhaseOf, normalizeAnswer } from "./attempt-answer.policy"
import type {
    AttemptAnswer,
    AttemptKind,
    AttemptResult,
    AttemptView,
    CoachGradeRequest,
    SubmitAttemptParams,
} from "./attempt.contracts"
import { AttemptLogEvent } from "./attempt.log-events"
import { toAttemptView } from "./attempt.mapper"
import { gradeChoice } from "./choice-grading.policy"
import { AttemptError, AttemptErrorCode } from "./errors/attempt.error"
import { NO_OUTCOME_LEVELS, levelsOf } from "./outcome-level.policy"
import type { AttemptRow } from "./persistence/attempt.rows"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"
import { coachRubricOf, gradeRubric } from "./rubric-grading.policy"
import { gradeSimulation } from "./simulation-grading.policy"

/** How long the coach has to grade one answer. */
const GRADING_TIMEOUT_MS = 60_000

/** How long a run may hold an attempt in grading without a sign of life before another run may take it over. */
const GRADING_STALE_MS = 2 * GRADING_TIMEOUT_MS

const toAttemptRow = (entity: LessonAttemptEntity): AttemptRow => ({
    attempt_id: entity.attemptId,
    learner_id: entity.learnerId,
    lesson_id: entity.lessonId,
    lesson_version: entity.lessonVersion,
    activity_id: entity.activityId,
    revision: entity.revision,
    kind: entity.kind,
    phase: entity.phase,
    locale: entity.locale,
    is_diagnostic: entity.isDiagnostic,
    answer: entity.answer,
    status: entity.status,
    result: entity.result,
    failure_code: entity.failureCode,
    submitted_at: entity.submittedAt,
    graded_at: entity.gradedAt,
})


/** The one thing a provider sees of an attempt: the answer as quoted data, the rubric and an opaque id that names no learner. */
const requestOf = (row: AttemptRow, activity: LessonActivity): CoachGradeRequest => ({
    requestId: row.attempt_id,
    locale: row.locale,
    prompt: activity.prompt,
    kind: row.kind === "exercise" ? "exercise" : "explain",
    answerText: row.answer.text ?? "",
    files: row.answer.files ?? [],
    rubric: coachRubricOf(activity),
    timeoutMs: GRADING_TIMEOUT_MS,
})

/** The attempt as a submit stores it: the row the insert answered, or null when the revision was already stored. */
type StoredAttempt = AttemptRow | null

@Injectable()
/**
 * The only writer of the lesson attempts: it stores every answer once per learner, activity and revision, grades choices and
 * simulations on the spot, grades written answers through the coach after the answer is stored, and raises the outcome levels
 * of the graded attempts.
 */
export class AttemptService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectTimer() private readonly timer: Timer,
        @InjectLogger() private readonly logger: Logger,
        @InjectAttemptCoach() private readonly coach: AttemptCoach,
        private readonly content: LessonContentService,
        private readonly fairUse: AttemptFairUseService,
        private readonly completion: AttemptCompletionService,
        @Optional() private readonly streak?: StreakService,
    ) {}

    /**
     * Stores the answer of a learner to an activity and grades it. Premium is needed for every phase but the free one, and
     * is checked before the answer is stored and before any coach call. A resend of the same revision with the same answer
     * answers the stored attempt (and retries the grading of a written answer that failed); the same revision with another
     * answer is refused.
     */
    async submit(params: SubmitAttemptParams): Promise<AttemptView> {
        const found = await this.content.activity({
            lessonId: params.lessonId,
            version: params.version,
            activityId: params.activityId,
            locale: params.locale,
        })
        const kind = attemptKindOf(found.activity)
        const phase = attemptPhaseOf(found)
        await this.content.requireAccess({
            learnerId: params.learnerId,
            phase,
            isPremium: found.isPremium,
            part: found.part,
        })
        const answer = normalizeAnswer(found.activity, kind, params.answer)
        const stored = await this.store(params, found.activity, kind, answer, phase)
        const row = stored ?? (await this.replay(params, answer))
        if (stored?.status === "graded") await this.afterGraded(stored)
        return row.status === "graded" ? toAttemptView(row) : this.grade(row, found.activity)
    }

    /** Grades a choice or a simulation on the spot; a written answer has no grade until the coach gives one. */
    private gradeNow(activity: LessonActivity, kind: AttemptKind, answer: AttemptAnswer): AttemptResult | null {
        if (kind === "choice") return gradeChoice(activity, answer)
        return kind === "simulation" ? gradeSimulation(activity, answer) : null
    }

    /**
     * Inserts the attempt with the outcome rows it trains in one transaction; a graded choice or simulation is inserted
     * graded and raises its outcome levels at once. Nothing is stored for a revision that already exists.
     */
    private store(
        params: SubmitAttemptParams,
        activity: LessonActivity,
        kind: AttemptKind,
        answer: AttemptAnswer,
        phase: LessonPhase,
    ): Promise<StoredAttempt> {
        const result = this.gradeNow(activity, kind, answer)
        const levels = result === null ? NO_OUTCOME_LEVELS : levelsOf(result)
        const now = this.clock.now()
        return this.entityManager.transaction(async (manager) => {
            const inserted = await manager
                .createQueryBuilder(LessonAttemptEntity, "a")
                .insert()
                .values({
                    learnerId: params.learnerId,
                    lessonId: params.lessonId,
                    lessonVersion: params.version,
                    activityId: params.activityId,
                    revision: params.revision,
                    kind,
                    phase,
                    locale: params.locale,
                    isDiagnostic: activity.isDiagnostic === true,
                    answer,
                    status: result === null ? "saved" : "graded",
                    result,
                    submittedAt: now,
                    gradedAt: result === null ? null : now,
                    updatedAt: now,
                })
                .orIgnore()
                .returning(["id"])
                .execute()
            if (!Array.isArray(inserted.raw) || inserted.raw.length === 0) return null
            const entity = await manager.findOne(LessonAttemptEntity, {
                where: {
                    learnerId: params.learnerId,
                    lessonId: params.lessonId,
                    lessonVersion: params.version,
                    activityId: params.activityId,
                    revision: params.revision,
                },
            })
            if (entity === null) return null
            await this.upsertOutcomes(
                manager,
                params.learnerId,
                params.lessonId,
                activity.outcomeIds,
                levels.understood,
                levels.proved,
                now,
            )
            return toAttemptRow(entity)
        })
    }

    /**
     * Finds the attempt a resend repeats; another answer under the same revision is a conflict. The order of the keys does
     * not count, because a jsonb column does not keep it; the order of a list does.
     */
    private async replay(params: SubmitAttemptParams, answer: AttemptAnswer): Promise<AttemptRow> {
        const entity = await this.entityManager.findOne(LessonAttemptEntity, {
            where: {
                learnerId: params.learnerId,
                lessonId: params.lessonId,
                lessonVersion: params.version,
                activityId: params.activityId,
                revision: params.revision,
            },
        })
        if (entity === null) throw new AttemptError({ code: AttemptErrorCode.NotSaved })
        if (!isDeepStrictEqual(entity.answer, answer)) throw new AttemptError({ code: AttemptErrorCode.RevisionConflict })
        return toAttemptRow(entity)
    }

    /** Takes a stored written answer for grading, asks the coach and keeps the grade or the failure code. */
    private async grade(row: AttemptRow, activity: LessonActivity): Promise<AttemptView> {
        const now = this.clock.now()
        const claimed = await this.claim(row.attempt_id, now)
        if (claimed === undefined) return this.current(row)
        const graded = await this.askCoach(claimed, activity)
        return graded.kind === "ok" ? this.complete(claimed, activity, graded.value) : this.fail(claimed, graded.code)
    }

    /** Takes the attempt for grading unless it is graded or another run holds it; answers the attempt as taken. */
    private async claim(attemptId: string, now: Date): Promise<AttemptRow | undefined> {
        const stale = new Date(now.getTime() - GRADING_STALE_MS)
        const updated = await this.entityManager
            .createQueryBuilder(LessonAttemptEntity, "a")
            .update(LessonAttemptEntity)
            .set({ status: "grading", failureCode: null, updatedAt: now })
            .where("attempt_id = :attemptId AND (status IN (:...retryable) OR (status = :grading AND updated_at < :stale))", {
                attemptId,
                retryable: ["saved", "failed"],
                grading: "grading",
                stale,
            })
            .execute()
        if ((updated.affected ?? 0) === 0) return undefined
        const entity = await this.entityManager.findOne(LessonAttemptEntity, { where: { attemptId } })
        return entity === null ? undefined : toAttemptRow(entity)
    }

    /**
     * Asks the coach for the grade under a deadline and checks it against the rubric, once the learner is inside the fair-use
     * limit of the day. A limit reached, a failure of the coach, a deadline or a grade the rubric refuses is a refusal with its
     * stable code, never a throw, so the answer stays saved.
     */
    private async askCoach(
        row: AttemptRow,
        activity: LessonActivity,
    ): Promise<Outcome<AttemptResult, AttemptErrorCode>> {
        try {
            if (!(await this.fairUse.isWithinDailyLimit(row.learner_id)))
                throw new AttemptError({ code: AttemptErrorCode.CoachLimitReached })
            const grade = await this.beforeDeadline(this.coach.grade(requestOf(row, activity)))
            return ok(gradeRubric(activity, row.answer, grade))
        } catch (cause) {
            const code = cause instanceof AttemptError ? cause.code : AttemptErrorCode.CoachUnavailable
            this.logger.error(AttemptLogEvent.GradingFailed, cause, {
                attemptId: row.attempt_id,
                activityId: row.activity_id,
                code,
            })
            return refused(code)
        }
    }

    /** Waits for the work, or fails with ATTEMPT_COACH_UNAVAILABLE once the grading deadline passes; the deadline is cancelled either way. */
    private async beforeDeadline<T>(work: Promise<T>): Promise<T> {
        const scheduled: Array<() => void> = []
        const expired = new Promise<never>((_resolve, reject) => {
            scheduled.push(
                this.timer.schedule(
                    () => reject(new AttemptError({ code: AttemptErrorCode.CoachUnavailable })),
                    GRADING_TIMEOUT_MS,
                ),
            )
        })
        try {
            return await Promise.race([work, expired])
        } finally {
            scheduled.forEach((cancel) => cancel())
        }
    }

    /** Stores the grade and raises the outcome levels in one transaction; answers the attempt as it stands when it is no longer being graded. */
    private async complete(row: AttemptRow, activity: LessonActivity, result: AttemptResult): Promise<AttemptView> {
        const now = this.clock.now()
        const levels = levelsOf(result)
        const completed = await this.entityManager.transaction(async (manager) => {
            const updated = await manager.update(
                LessonAttemptEntity,
                { attemptId: row.attempt_id, status: "grading" },
                { status: "graded", result, failureCode: null, gradedAt: now, updatedAt: now },
            )
            if ((updated.affected ?? 0) === 0) return undefined
            const entity = await manager.findOne(LessonAttemptEntity, { where: { attemptId: row.attempt_id } })
            if (entity === null) return undefined
            await this.upsertOutcomes(
                manager,
                row.learner_id,
                row.lesson_id,
                activity.outcomeIds,
                levels.understood,
                levels.proved,
                now,
            )
            return toAttemptRow(entity)
        })
        if (completed !== undefined) await this.afterGraded(completed)
        return completed === undefined ? this.current(row) : toAttemptView(completed)
    }

    private async upsertOutcomes(
        manager: EntityManager,
        learnerId: string,
        lessonId: string,
        outcomeIds: ReadonlyArray<string>,
        understood: number,
        proved: number,
        now: Date,
    ): Promise<void> {
        const unique = [...new Set(outcomeIds)]
        if (unique.length === 0) return
        const existing = await manager.find(LessonOutcomeLevelEntity, {
            where: { learnerId, lessonId, outcomeId: In(unique) },
            take: LIST_ROWS_MAX,
        })
        const byId = new Map(existing.map((entry) => [entry.outcomeId, entry]))
        const rows = unique.map((outcomeId) => {
            const prev = byId.get(outcomeId)
            return {
                learnerId,
                lessonId,
                outcomeId,
                understood: Math.max(prev?.understood ?? 0, understood),
                proved: Math.max(prev?.proved ?? 0, proved),
                updatedAt: now,
            }
        })
        await manager.upsert(LessonOutcomeLevelEntity, rows, ["learnerId", "lessonId", "outcomeId"])
    }

    /**
     * Tells the streak (one graded attempt of Essentials, counted once per attempt id) that a graded attempt was stored, and
     * finishes the lesson when this was the last required activity (`AttemptCompletionService`). Neither can fail the attempt.
     */
    private async afterGraded(row: AttemptRow): Promise<void> {
        try {
            await this.streak?.recordStreakAction(row.learner_id, "essentials", "graded-attempt", {
                actionId: `attempt:${row.attempt_id}`,
                sourceRef: row.attempt_id,
            })
            await this.completion.complete(row)
        } catch (cause) {
            this.logger.error(AttemptLogEvent.AfterGradedFailed, cause, { attemptId: row.attempt_id })
        }
    }

    /** Marks the attempt failed with the stable code; answers the attempt as it stands when it is no longer being graded. */
    private async fail(row: AttemptRow, code: AttemptErrorCode): Promise<AttemptView> {
        const updated = await this.entityManager.update(
            LessonAttemptEntity,
            { attemptId: row.attempt_id, status: "grading" },
            { status: "failed", failureCode: code, updatedAt: this.clock.now() },
        )
        if ((updated.affected ?? 0) === 0) return this.current(row)
        const entity = await this.entityManager.findOne(LessonAttemptEntity, { where: { attemptId: row.attempt_id } })
        return entity === null ? this.current(row) : toAttemptView(toAttemptRow(entity))
    }

    /** Reads the attempt again as it stands. */
    private async current(row: AttemptRow): Promise<AttemptView> {
        const found = await this.entityManager.findOne(LessonAttemptEntity, {
            where: { learnerId: row.learner_id, attemptId: row.attempt_id },
        })
        if (found === null) throw new AttemptError({ code: AttemptErrorCode.NotSaved })
        return toAttemptView(toAttemptRow(found))
    }
}
