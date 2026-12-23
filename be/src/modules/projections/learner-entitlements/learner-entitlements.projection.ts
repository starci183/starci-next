import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { InjectNotificationProducer, type NotificationProducerPort } from "@modules/domain/notification"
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
    /** The granted plan, told to the learner; null or absent when the event carries none. */
    readonly term?: string | null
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
    /** The plan taken back, told to the learner; null or absent when the event carries none. */
    readonly term?: string | null
    /** When the entitlement was revoked, as an ISO-8601 string; the premium end time when the event names no standing one. */
    readonly revokedAt: string
    /** The end of the Premium that still stands, as an ISO-8601 string; null or absent when the event carries none. */
    readonly endsAt?: string | null
    /** Commerce's instant of the change, as an ISO-8601 string; null or absent when the event carries none. */
    readonly changedAt?: string | null
    /** Id of the event that caused the revocation, stored with the row; null or absent when none. */
    readonly sourceEventId?: string | null
}

/** What a grant and a revocation have in common. */
type RecordedChange = Pick<RecomputeEntitlementRevokeParams, "learnerId" | "term" | "changedAt" | "sourceEventId">

@Injectable()
/**
 * Local read model for learner entitlements in `core`: the sole writer of `public.learner_entitlement_projections`. After it recorded
 * a change that came as an event it stores the learner's notice of it, once per event.
 */
export class LearnerEntitlementsProjection {
    constructor(
        @InjectEntityManagerOf("core") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectNotificationProducer() private readonly notifications: NotificationProducerPort,
    ) {}

    /** Records the Premium end of a grant and tells the learner, unless the row already holds a later change. */
    async recomputeGrant(params: RecomputeEntitlementGrantParams): Promise<void> {
        const premiumUntil = params.endsAt === null ? LIFETIME_PREMIUM_UNTIL : new Date(params.endsAt)
        await this.record(params, premiumUntil, params.startsAt)
        if (await this.holdsChangeOf(params)) await this.tell("premium.activated", params, premiumUntil)
    }

    /**
     * Records the Premium end that still stands after a revocation, unless the row already holds a later change. The learner is
     * told either way: the money of that order went back, also when a later purchase was recorded first.
     */
    async recomputeRevoke(params: RecomputeEntitlementRevokeParams): Promise<void> {
        const premiumUntil = new Date(params.endsAt ?? params.revokedAt)
        await this.record(params, premiumUntil, params.revokedAt)
        await this.tell("premium.revoked", params, premiumUntil)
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

    /** Whether the row holds the change of this very event, on its first delivery and on a repeat alike. */
    private async holdsChangeOf(change: RecordedChange): Promise<boolean> {
        if (change.sourceEventId === null || change.sourceEventId === undefined) return false
        const row = await this.entityManager.findOne(LearnerEntitlementsProjectionEntity, {
            where: { learnerId: change.learnerId },
        })
        return row?.sourceEventId === change.sourceEventId
    }

    /** Stores the learner's notice of a change that came as an event. */
    private async tell(
        kind: "premium.activated" | "premium.revoked",
        change: RecordedChange,
        premiumUntil: Date,
    ): Promise<void> {
        if (change.sourceEventId === null || change.sourceEventId === undefined) return
        const until = premiumUntil.toISOString()
        const plan = change.term ?? null
        await this.notifications.notifyOnce(
            change.sourceEventId,
            change.learnerId,
            kind,
            plan === null ? { until } : { plan, until },
            "/premium",
        )
    }

    /** Writes the row in one statement that leaves a later change in place. */
    private async record(
        change: RecordedChange,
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
