import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import type { LessonProgressChangedPayload, LessonProgressOutcome } from "@modules/events/learning"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf, LIST_ROWS_MAX, advisoryXactLock } from "@modules/platform/database"
import { LessonProgressProjectionEntity } from "./lesson-progress.projection-entity"

/** Proved outcomes of one learner in one lesson, as `learning.lesson-progress-changed` states them. */
export interface RecomputeLessonProgressParams extends LessonProgressChangedPayload {
    /** Id of the event that carries them. */
    readonly sourceEventId: string
}

/** Whose proofs are read, in which lesson. */
export interface LessonProgressLookup {
    /** Id of the learner. */
    readonly learnerId: string
    /** Id of the lesson. */
    readonly lessonId: string
}

/** The proved outcomes of one learner in one lesson. */
export interface LessonProgressProofs {
    /** The outcomes proved; one that is missing is not proved. */
    readonly outcomes: ReadonlyArray<LessonProgressOutcome>
}

@Injectable()
/**
 * The `career` database's own read model of what learners proved in lessons, the sole writer of
 * `career.career_lesson_progress_projections`, so the career area never asks the learning database.
 */
export class LessonProgressProjection {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Keeps the highest level per outcome: a repeated, partial or late event never lowers a proof. */
    async recomputeProgress(params: RecomputeLessonProgressParams): Promise<void> {
        const { learnerId, lessonId } = params
        await this.entityManager.transaction(async (manager) => {
            await advisoryXactLock(manager, `lesson-progress:${learnerId}:${lessonId}`)
            const held = await manager.find(LessonProgressProjectionEntity, {
                where: { learnerId, lessonId },
                take: LIST_ROWS_MAX,
            })
            const levels = new Map(held.map((row) => [row.outcomeId, row.proved]))
            const raised = params.outcomes.filter((outcome) => outcome.proved > (levels.get(outcome.id) ?? 0))
            if (raised.length === 0) return
            const updatedAt = this.clock.now()
            await manager.upsert(
                LessonProgressProjectionEntity,
                raised.map((outcome) => ({
                    learnerId,
                    lessonId,
                    outcomeId: outcome.id,
                    proved: outcome.proved,
                    sourceEventId: params.sourceEventId,
                    updatedAt,
                })),
                ["learnerId", "lessonId", "outcomeId"],
            )
        })
    }

    /** The outcomes the learner proved in the lesson. */
    async getProgress(lookup: LessonProgressLookup): Promise<LessonProgressProofs> {
        const rows = await this.entityManager.find(LessonProgressProjectionEntity, {
            where: { learnerId: lookup.learnerId, lessonId: lookup.lessonId },
            take: LIST_ROWS_MAX,
        })
        return { outcomes: rows.map((row) => ({ id: row.outcomeId, proved: row.proved })) }
    }
}
