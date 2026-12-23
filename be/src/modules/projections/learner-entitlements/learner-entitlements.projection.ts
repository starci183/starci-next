import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { LearnerEntitlementsProjectionEntity } from "./learner-entitlements.projection-entity"

const LIFETIME_PREMIUM_UNTIL = new Date("9999-12-31T23:59:59.000Z")

/** An arriving change overwrites the held one only when commerce made it later: events may arrive twice and in any order. */
const NEWER_CHANGE = '"held"."source_changed_at" IS NULL OR "held"."source_changed_at" < EXCLUDED."source_changed_at"'

/** Input for recording a granted entitlement in the local projection. */
export interface RecomputeEntitlementGrantParams {
    /** Id of the learner who received the entitlement. */
    readonly learnerId: string
    /** When the entitlement ends as an ISO-8601 string, or null for a lifetime grant that never expires. */
    readonly endsAt: string | null
    /** When the grant starts, as an ISO-8601 string; it orders a grant that carries no `changedAt`. */
    readonly startsAt: string
    /** Commerce's instant of the change, as an ISO-8601 string; null or absent when the event carries none. */
    readonly changedAt?: string | null
    /** Id of the event that caused this grant, stored with the row; null or absent when none. */
    readonly sourceEventId?: string | null
}

/** Input for recording a revoked entitlement in the local projection. */
export interface RecomputeEntitlementRevokeParams {
    /** Id of the learner whose entitlement was revoked. */
    readonly learnerId: string
    /** When the entitlement was revoked, as an ISO-8601 string; the premium end time when the event names no standing one. */
    readonly revokedAt: string
    /** The end of the Premium that still stands, as an ISO-8601 string; null or absent when the event carries none. */
    readonly endsAt?: string | null
    /** Commerce's instant of the change, as an ISO-8601 string; null or absent when the event carries none. */
    readonly changedAt?: string | null
    /** Id of the event that caused the revocation, stored with the row; null or absent when none. */
    readonly sourceEventId?: string | null
}

@Injectable()
/** Local read model for learner entitlements in `core`: the sole writer of `public.learner_entitlement_projections`. */
export class LearnerEntitlementsProjection {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Records the Premium end of a grant, unless the row already holds a later change. */
    recomputeGrant(params: RecomputeEntitlementGrantParams): Promise<void> {
        return this.record(
            params,
            params.endsAt === null ? LIFETIME_PREMIUM_UNTIL : new Date(params.endsAt),
            params.startsAt,
        )
    }

    /** Records the Premium end that still stands after a revocation, unless the row already holds a later change. */
    recomputeRevoke(params: RecomputeEntitlementRevokeParams): Promise<void> {
        return this.record(params, new Date(params.endsAt ?? params.revokedAt), params.revokedAt)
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

    /** Writes the row in one statement that leaves a later change in place. */
    private async record(
        change: Pick<RecomputeEntitlementRevokeParams, "learnerId" | "changedAt" | "sourceEventId">,
        premiumUntil: Date,
        orderedBy: string,
    ): Promise<void> {
        await this.entityManager
            .createQueryBuilder(LearnerEntitlementsProjectionEntity, "held")
            .insert()
            .values({
                learnerId: change.learnerId,
                premiumUntil,
                sourceEventId: change.sourceEventId ?? null,
                sourceChangedAt: new Date(change.changedAt ?? orderedBy),
                updatedAt: this.clock.now(),
            })
            .orUpdate(["premium_until", "source_event_id", "source_changed_at", "updated_at"], ["learner_id"], {
                overwriteCondition: { where: NEWER_CHANGE },
            })
            .execute()
    }
}
