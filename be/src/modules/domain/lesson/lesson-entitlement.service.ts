import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { LessonEntitlementEntity } from "./persistence/entities/lesson-entitlement.entity"

@Injectable()
/** Reads whether a learner currently holds an active Premium entitlement from the local `core` projection table. */
export class LessonEntitlementService {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Returns true when the learner has an active Premium entitlement at the current clock instant. */
    async hasActiveEntitlement(learnerId: string): Promise<boolean> {
        const row = await this.entityManager.findOne(LessonEntitlementEntity, {
            where: { learnerId },
        })
        if (row === null) return false
        return row.premiumUntil.getTime() > this.clock.now().getTime()
    }
}
