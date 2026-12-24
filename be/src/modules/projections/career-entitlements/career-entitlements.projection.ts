import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { CareerEntitlementsProjectionEntity } from "./career-entitlements.projection-entity"

/** The end of a lifetime grant (`endsAt: null`): Premium that never lapses. */
const LIFETIME_PREMIUM_UNTIL = "9999-12-31T23:59:59.000Z"

/** An arriving change overwrites the held one only when commerce made it later: events may arrive twice and in any order. */
const NEWER_CHANGE = '"held"."source_changed_at" IS NULL OR "held"."source_changed_at" < EXCLUDED."source_changed_at"'

/** What every `commerce.entitlement-*` event says of the learner's change. */
interface RecomputeCareerEntitlementParams {
    /** Id of the learner whose Premium window changes. */
    readonly learnerId: string
    /** Commerce's instant of the change, as an ISO-8601 string; null or absent when the event carries none. */
    readonly changedAt?: string | null
    /** Id of the event that carries the change. */
    readonly sourceEventId: string
}

/** A granted entitlement, as its event states it. */
export interface RecomputeCareerEntitlementGrantParams extends RecomputeCareerEntitlementParams {
    /** When the entitlement ends as an ISO-8601 string, or null for a lifetime grant that never expires. */
    readonly endsAt: string | null
    /** When the grant starts, as an ISO-8601 string; it orders a grant that carries no `changedAt`. */
    readonly startsAt: string
}

/** A revoked entitlement, as its event states it. */
export interface RecomputeCareerEntitlementRevokeParams extends RecomputeCareerEntitlementParams {
    /** When the entitlement was revoked, as an ISO-8601 string; the end of Premium when the event names no standing one. */
    readonly revokedAt: string
    /** The end of the Premium that still stands, as an ISO-8601 string; null or absent when the event carries none. */
    readonly endsAt?: string | null
}

@Injectable()
/**
 * The `career` database's own read model of learner Premium, the sole writer of `career.career_entitlement_projections`: the
 * career-worker writes it from `commerce.entitlement-granted` and `commerce.entitlement-revoked`, and the relay and project
 * capabilities read it, so `career` never asks the commerce database.
 */
export class CareerEntitlementsProjection {
    constructor(
        @InjectEntityManagerOf("career") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
    ) {}

    /** Records the Premium end of a grant, unless the row already holds a later change. */
    recomputeGrant(params: RecomputeCareerEntitlementGrantParams): Promise<void> {
        return this.record(params, params.endsAt ?? LIFETIME_PREMIUM_UNTIL, params.startsAt)
    }

    /** Records the Premium end that still stands after a revocation, unless the row already holds a later change. */
    recomputeRevoke(params: RecomputeCareerEntitlementRevokeParams): Promise<void> {
        return this.record(params, params.endsAt ?? params.revokedAt, params.revokedAt)
    }

    /** True while the learner's Premium window is open now. */
    async getHasActiveEntitlement(learnerId: string): Promise<boolean> {
        const row = await this.entityManager.findOne(CareerEntitlementsProjectionEntity, { where: { learnerId } })
        return row !== null && row.premiumUntil.getTime() > this.clock.now().getTime()
    }

    /** Writes the row in one statement that leaves a later change in place. */
    private async record(change: RecomputeCareerEntitlementParams, until: string, orderedBy: string): Promise<void> {
        await this.entityManager
            .createQueryBuilder(CareerEntitlementsProjectionEntity, "held")
            .insert()
            .values({
                learnerId: change.learnerId,
                premiumUntil: new Date(until),
                sourceEventId: change.sourceEventId,
                sourceChangedAt: new Date(change.changedAt ?? orderedBy),
                updatedAt: this.clock.now(),
            })
            .orUpdate(["premium_until", "source_event_id", "source_changed_at", "updated_at"], ["learner_id"], {
                overwriteCondition: { where: NEWER_CHANGE },
            })
            .execute()
    }
}
