import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { LessonContentService } from "@modules/domain/lesson"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import type { SaveSimulationProgressParams, SimulationProgressView } from "./attempt.contracts"
import { toSimulationView } from "./attempt.mapper"
import { AttemptError, AttemptErrorCode } from "./errors/attempt.error"
import { LessonSimulationProgressEntity } from "./persistence/entities/lesson-simulation-progress.entity"
import { simulationPositionOf } from "./simulation-progress.policy"

@Injectable()
/**
 * Keeps where a learner stands in a simulation so a reload finds the same state: the current state, the path to it and every
 * branch ever tried. The path is replayed through the stored state machine before it is kept, so nothing impossible is saved.
 */
export class AttemptSimulationService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        private readonly content: LessonContentService,
    ) {}

    /**
     * Saves the position after a step or a step back. Premium is needed for every phase but the free one, as for a submit.
     * The branches tried only grow; the current state and the path are replaced.
     */
    async save(params: SaveSimulationProgressParams): Promise<SimulationProgressView> {
        const found = await this.content.activity({
            lessonId: params.lessonId,
            version: params.version,
            activityId: params.activityId,
            locale: params.locale,
        })
        if (found.phase === "retrieval") throw new AttemptError({ code: AttemptErrorCode.ActivityUnsupported })
        await this.content.requireAccess({
            learnerId: params.learnerId,
            phase: found.phase,
            isPremium: found.isPremium,
        })
        const position = simulationPositionOf(found.activity, params)
        const now = this.clock.now()
        const saved = await this.entityManager.transaction(async (manager) => {
            const existing = await manager.findOne(LessonSimulationProgressEntity, {
                where: { learnerId: params.learnerId, lessonId: params.lessonId, activityId: params.activityId },
                lock: { mode: "pessimistic_write" },
            })
            const tried =
                existing?.lessonVersion === params.version
                    ? [...new Set([...existing.triedTransitionIds, ...position.transitionIds])].sort((a, b) =>
                          a.localeCompare(b),
                      )
                    : [...position.transitionIds]
            await manager.upsert(
                LessonSimulationProgressEntity,
                {
                    learnerId: params.learnerId,
                    lessonId: params.lessonId,
                    activityId: params.activityId,
                    lessonVersion: params.version,
                    currentStateId: position.currentStateId,
                    actionIds: [...position.actionIds],
                    triedTransitionIds: tried,
                    updatedAt: now,
                },
                ["learnerId", "lessonId", "activityId"],
            )
            return {
                activity_id: params.activityId,
                current_state_id: position.currentStateId,
                action_ids: [...position.actionIds],
                tried_transition_ids: tried,
                updated_at: now,
            }
        })
        return toSimulationView(saved)
    }
}
