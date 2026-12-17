import { Injectable } from "@nestjs/common"
import { In, MoreThanOrEqual, type EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { DEFAULT_DAILY_GRADING_LIMIT } from "./attempt.config"
import { InjectAttemptOptions } from "./attempt.decorators"
import type { AttemptOptions } from "./attempt.options"
import { LessonAttemptEntity } from "./persistence/entities/lesson-attempt.entity"

@Injectable()
/** The fair-use cap of the AI coach: a learner gets a fixed number of coach gradings per UTC day and sees no credits. */
export class AttemptFairUseService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectAttemptOptions() private readonly options: AttemptOptions,
    ) {}

    /**
     * Whether the learner may have one more written answer graded: fewer graded since the start of the UTC day than the limit
     * (the app's `dailyGradingLimit`, else 100). Only graded answers count, so a failed grading never costs the learner a turn.
     */
    async isWithinDailyLimit(learnerId: string): Promise<boolean> {
        const now = this.clock.now()
        const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
        const gradings = await this.entityManager.count(LessonAttemptEntity, {
            where: {
                learnerId,
                kind: In(["explain", "exercise"]),
                status: "graded",
                gradedAt: MoreThanOrEqual(dayStart),
            },
        })
        return gradings < (this.options.dailyGradingLimit ?? DEFAULT_DAILY_GRADING_LIMIT)
    }
}
