import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { CareerEntitlementsProjectionEntity } from "./career-entitlements.projection-entity"

/** The end of a lifetime grant (`endsAt: null`): Premium that never lapses. */
const LIFETIME_PREMIUM_UNTIL = "9999-12-31T23:59:59.000Z"

/** One change of a learner's Premium window, as a `commerce.entitlement-*` event states it. */
export interface RecomputeCareerEntitlementParams {
    /** Id of the learner whose Premium window changes. */
    readonly learnerId: string
    /** The new end of the window as an ISO-8601 string: the grant's `endsAt` (null for lifetime) or the revocation instant. */
    readonly until: string | null
    /** Id of the event that carries the change. */
    readonly sourceEventId: string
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

    /** Writes the learner's new Premium end; replaying the same event writes the same row. */
    async recomputeWindow(params: RecomputeCareerEntitlementParams): Promise<void> {
        const row: CareerEntitlementsProjectionEntity = {
            learnerId: params.learnerId,
            premiumUntil: new Date(params.until ?? LIFETIME_PREMIUM_UNTIL),
            sourceEventId: params.sourceEventId,
            updatedAt: this.clock.now(),
        }
        await this.entityManager.upsert(CareerEntitlementsProjectionEntity, row, ["learnerId"])
    }

    /** True while the learner's Premium window is open now. */
    async getHasActiveEntitlement(learnerId: string): Promise<boolean> {
        const row = await this.entityManager.findOne(CareerEntitlementsProjectionEntity, { where: { learnerId } })
        return row !== null && row.premiumUntil.getTime() > this.clock.now().getTime()
    }
}
