import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { LearnerEntitlementsProjectionEntity } from "./learner-entitlements.projection-entity"

const LIFETIME_PREMIUM_UNTIL = new Date("9999-12-31T23:59:59.000Z")

/** Input for recording a granted entitlement in the local projection. */
export interface RecomputeEntitlementGrantParams {
    readonly learnerId: string
    readonly endsAt: string | null
    readonly sourceEventId?: string | null
}

/** Input for recording a revoked entitlement in the local projection. */
export interface RecomputeEntitlementRevokeParams {
    readonly learnerId: string
    readonly revokedAt: string
    readonly sourceEventId?: string | null
}

@Injectable()
/** Local read model for learner entitlements in `core`: the sole writer of `public.learner_entitlement_projections`. */
export class LearnerEntitlementsProjection {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Upserts a learner's entitlement expiration timestamp from a granted event. */
    async recomputeGrant(params: RecomputeEntitlementGrantParams): Promise<void> {
        const premiumUntil = params.endsAt === null ? LIFETIME_PREMIUM_UNTIL : new Date(params.endsAt)
        await this.entityManager.upsert(
            LearnerEntitlementsProjectionEntity,
            {
                learnerId: params.learnerId,
                premiumUntil,
                sourceEventId: params.sourceEventId ?? null,
                updatedAt: this.clock.now(),
            },
            ["learnerId"],
        )
    }

    /** Marks a learner's entitlement as ended at `revokedAt`. */
    async recomputeRevoke(params: RecomputeEntitlementRevokeParams): Promise<void> {
        await this.entityManager.upsert(
            LearnerEntitlementsProjectionEntity,
            {
                learnerId: params.learnerId,
                premiumUntil: new Date(params.revokedAt),
                sourceEventId: params.sourceEventId ?? null,
                updatedAt: this.clock.now(),
            },
            ["learnerId"],
        )
    }

    /** Returns true when the learner has an active premium entitlement at `at` (defaults to now). */
    async getHasActiveEntitlement(learnerId: string, at?: Date): Promise<boolean> {
        const instant = at ?? this.clock.now()
        const row = await this.entityManager.findOne(LearnerEntitlementsProjectionEntity, {
            where: { learnerId },
        })
        if (row === null) return false
        return row.premiumUntil.getTime() > instant.getTime()
    }
}
