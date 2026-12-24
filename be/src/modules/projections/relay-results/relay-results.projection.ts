import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { AttemptRelayRun, AttemptRelayRuns } from "@modules/domain/attempt"
import type { HarnessRelayResults, HarnessRunRow } from "@modules/domain/harness"
import type { HarnessResultRecordedPayload, LessonRunRecordedPayload } from "@modules/events/career"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX } from "@modules/platform/database"
import { isRecord } from "@modules/platform/primitives"
import { HarnessRelayResultProjectionEntity } from "./harness-relay-result.projection-entity"
import { LessonRelayRunProjectionEntity } from "./lesson-relay-run.projection-entity"

/** One `career.*-recorded` event as the projection writes it: its payload and the id of the event. */
export interface RecomputeRelayResultParams<TPayload> {
    /** The payload of the event. */
    readonly payload: TPayload
    /** Id of the event that carries it. */
    readonly sourceEventId: string
}

@Injectable()
/**
 * The `core` database's own copy of what a learner's paired devices ran, the sole writer of `public.harness_relay_results` and
 * `public.lesson_relay_runs`: the learning-worker writes the newest result of each check from `career.harness-result-recorded`
 * and `career.lesson-run-recorded`, and the harness, the progress and the lesson hints read it here, so `learning` never asks the
 * career database. Events may arrive twice or out of order: a row is only replaced by a result that is not older.
 */
export class RelayResultsProjection implements HarnessRelayResults, AttemptRelayRuns {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Keeps a /harness result when it is the newest of its learner, task, check and ref. */
    async recomputeHarnessResult(params: RecomputeRelayResultParams<HarnessResultRecordedPayload>): Promise<void> {
        const { payload, sourceEventId } = params
        await this.entityManager
            .createQueryBuilder(HarnessRelayResultProjectionEntity, "harness_relay_results")
            .insert()
            .into(HarnessRelayResultProjectionEntity)
            .values({
                learnerId: payload.learnerId,
                slot: payload.slot,
                taskId: payload.taskId,
                checkId: payload.checkId,
                ref: payload.ref ?? "",
                passed: payload.passed,
                commitSha: payload.commit,
                why: payload.why,
                detail: payload.detail,
                ranAt: new Date(payload.at),
                sourceEventId,
                updatedAt: this.clock.now(),
            })
            .orUpdate(
                ["passed", "commit_sha", "why", "detail", "ran_at", "source_event_id", "updated_at"],
                ["learner_id", "slot", "task_id", "check_id", "ref"],
                { overwriteCondition: { where: "harness_relay_results.ranAt <= EXCLUDED.ran_at" } },
            )
            .execute()
    }

    /** Keeps a lesson run result when it is the newest of its learner, lesson and check. */
    async recomputeLessonRun(params: RecomputeRelayResultParams<LessonRunRecordedPayload>): Promise<void> {
        const { payload, sourceEventId } = params
        await this.entityManager
            .createQueryBuilder(LessonRelayRunProjectionEntity, "lesson_relay_runs")
            .insert()
            .into(LessonRelayRunProjectionEntity)
            .values({
                learnerId: payload.learnerId,
                lessonId: payload.lessonId,
                scenarioId: payload.scenarioId,
                slot: payload.slot,
                passed: payload.passed,
                ranAt: new Date(payload.at),
                sourceEventId,
                updatedAt: this.clock.now(),
            })
            .orUpdate(
                ["slot", "passed", "ran_at", "source_event_id", "updated_at"],
                ["learner_id", "lesson_id", "scenario_id"],
                { overwriteCondition: { where: "lesson_relay_runs.ranAt <= EXCLUDED.ran_at" } },
            )
            .execute()
    }

    /** The newest result of each e2e of every build the learner ran. */
    getBuildResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>> {
        return this.harnessResults(learnerId, "harness-stage")
    }

    /** The newest result of each doctor probe of both tools. */
    getDoctorResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>> {
        return this.harnessResults(learnerId, "harness-doctor")
    }

    /** The newest result of each trap and tool. */
    getTrialResults(learnerId: string): Promise<ReadonlyArray<HarnessRunRow>> {
        return this.harnessResults(learnerId, "harness-trial")
    }

    /** The newest result of each check of a lesson the learner ran. */
    async getRuns(learnerId: string, lessonId: string): Promise<ReadonlyArray<AttemptRelayRun>> {
        const rows = await this.entityManager.find(LessonRelayRunProjectionEntity, {
            where: { learnerId, lessonId },
            order: { ranAt: "DESC", scenarioId: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => ({
            slot: row.slot,
            status: row.passed ? "passed" : "failed",
            scenarioId: row.scenarioId,
        }))
    }

    private async harnessResults(learnerId: string, slot: string): Promise<ReadonlyArray<HarnessRunRow>> {
        const rows = await this.entityManager.find(HarnessRelayResultProjectionEntity, {
            where: { learnerId, slot },
            order: { ranAt: "DESC", id: "ASC" },
            take: LIST_ROWS_MAX,
        })
        return rows.map((row) => ({
            taskId: row.taskId,
            checkId: row.checkId,
            ref: row.ref === "" ? null : row.ref,
            passed: row.passed,
            commit: row.commitSha,
            why: row.why,
            detail: isRecord(row.detail) ? row.detail : null,
            at: row.ranAt.toISOString(),
        }))
    }
}
