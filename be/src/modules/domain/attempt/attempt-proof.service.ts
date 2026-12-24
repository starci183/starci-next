import { Injectable, Optional } from "@nestjs/common"
import { LessThan, type EntityManager } from "typeorm"
import { StreakService } from "@modules/domain/streak"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import type { RecordMutationScoreParams } from "./attempt.contracts"
import { AttemptLogEvent } from "./attempt.log-events"
import { AttemptError, AttemptErrorCode } from "./errors/attempt.error"
import { provedLevelOf } from "./outcome-level.policy"
import { LessonIncidentScoreEntity } from "./persistence/entities/lesson-incident-score.entity"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"
import { AttemptProofAnnouncementService } from "./attempt-proof-announcement.service"

@Injectable()
/**
 * The only writer of the proved level. A graded attempt raises understanding only; an outcome is proved when the incident
 * mutation score of the learner in the lesson meets the threshold (owner ruling 2026-11-08).
 */
export class AttemptProofService {
    constructor(
        private readonly announcement: AttemptProofAnnouncementService,
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectLogger() private readonly logger: Logger,
        @Optional() private readonly streak?: StreakService,
    ) {}

    /**
     * Records the mutation score (percent, a whole number from 0 to 100) the tests of a learner reached in the incident of a
     * lesson, keeping the best, and proves the outcomes the learner fully understood once the best score meets the threshold.
     * Answers the proved level the lesson now gives (2 or 0). A score that itself meets the threshold is an incident handled, which
     * counts once per incident for the streak. A score outside 0 to 100 is refused with ATTEMPT_ANSWER_INVALID.
     */
    async recordMutationScore(params: RecordMutationScoreParams): Promise<number> {
        if (!Number.isInteger(params.mutationScore) || params.mutationScore < 0 || params.mutationScore > 100) {
            throw new AttemptError({ code: AttemptErrorCode.AnswerInvalid })
        }
        const now = this.clock.now()
        const level = await this.entityManager.transaction(async (manager) => {
            const existing = await manager.findOne(LessonIncidentScoreEntity, {
                where: { learnerId: params.learnerId, lessonId: params.lessonId },
                lock: { mode: "pessimistic_write" },
            })
            const best =
                existing === null ? params.mutationScore : Math.max(existing.mutationScore, params.mutationScore)
            if (existing === null) {
                await manager.insert(LessonIncidentScoreEntity, {
                    learnerId: params.learnerId,
                    lessonId: params.lessonId,
                    mutationScore: best,
                    updatedAt: now,
                })
            } else if (params.mutationScore > existing.mutationScore) {
                await manager.update(
                    LessonIncidentScoreEntity,
                    { learnerId: params.learnerId, lessonId: params.lessonId },
                    { mutationScore: best, updatedAt: now },
                )
            }
            const proved = provedLevelOf(best)
            if (proved > 0) {
                const raised = await manager.update(
                    LessonOutcomeLevelEntity,
                    {
                        learnerId: params.learnerId,
                        lessonId: params.lessonId,
                        understood: 2,
                        proved: LessThan(proved),
                    },
                    { proved, updatedAt: now },
                )
                if ((raised.affected ?? 0) > 0) await this.announcement.announce(manager, params)
            }
            return proved
        })
        if (provedLevelOf(params.mutationScore) > 0) await this.countHandled(params)
        return level
    }

    /** Tells the streak that the incident was handled; a failure is logged and never undoes the stored score. */
    private async countHandled(params: RecordMutationScoreParams): Promise<void> {
        try {
            await this.streak?.recordStreakAction(params.learnerId, "incidents", "graded-attempt", {
                actionId: `incident:${params.lessonId}`,
                sourceRef: params.lessonId,
            })
        } catch (cause) {
            this.logger.error(AttemptLogEvent.AfterIncidentFailed, cause, { lessonId: params.lessonId })
        }
    }
}
