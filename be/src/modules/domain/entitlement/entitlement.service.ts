import { Injectable, Optional } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { EntitlementGrantedEvent, EntitlementRevokedEvent } from "@modules/events/commerce"
import { InjectClock, type Clock } from "@modules/platform/clock"
import { InjectEntityManagerOf } from "@modules/platform/database"
import { InjectEventBus, type MessageBus } from "@modules/platform/event-bus"
import { eachInOrder } from "@modules/platform/primitives"
import { InjectEntitlementOptions } from "./entitlement.decorators"
import { essentialFreePartsOf, openEssentialPartsOf } from "./entitlement-essential.policy"
import type { EntitlementOptions } from "./entitlement.options"
import type {
    DevGrantParams,
    EssentialPartsList,
    Entitlement,
    GrantPremiumParams,
    OptionalPremiumUntil,
    PremiumUntilParams,
    RebuildPremiumParams,
} from "./entitlement.contracts"
import { EntitlementError, EntitlementErrorCode } from "./errors/entitlement.error"
import { EntitlementEntity } from "./persistence/entities/entitlement.entity"

/** Adds `months` calendar months in UTC, clamping the day of month to the target month's last day. */
const addUtcMonths = (base: Date, months: number): Date => {
    const year = base.getUTCFullYear()
    const month = base.getUTCMonth() + months
    const targetYear = year + Math.floor(month / 12)
    const targetMonth = ((month % 12) + 12) % 12
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate()
    const day = Math.min(base.getUTCDate(), lastDay)
    return new Date(
        Date.UTC(
            targetYear,
            targetMonth,
            day,
            base.getUTCHours(),
            base.getUTCMinutes(),
            base.getUTCSeconds(),
            base.getUTCMilliseconds(),
        ),
    )
}

/**
 * The instant of a learner's next change: now, or just after the previous change when the clock has not passed it, so commerce's
 * changes of one learner always have a strict order that a consumer can follow whatever order the events arrive in.
 */
const nextChangeAt = (now: Date, previous: ReadonlyArray<Date | undefined>): Date =>
    new Date(Math.max(now.getTime(), ...previous.map((at) => (at === undefined ? 0 : at.getTime() + 1))))

@Injectable()
/** Reads Premium access and applies terms already verified by the purchase capability. */
export class EntitlementService {
    constructor(
        @InjectEntityManagerOf("commerce") private readonly entityManager: EntityManager,
        @InjectClock() private readonly clock: Clock,
        @InjectEntitlementOptions() private readonly options: EntitlementOptions,
        @Optional() @InjectEventBus() private readonly bus?: MessageBus,
    ) {}

    /** The stored end instant, or null when the learner has never held Premium. */
    async premiumUntil(params: PremiumUntilParams): Promise<OptionalPremiumUntil> {
        const row = await this.entityManager.findOne(EntitlementEntity, { where: { learnerId: params.learnerId } })
        return row === null ? null : row.premiumUntil.toISOString()
    }

    /** Whether the learner's entitlement end is later than the current injected time. */
    async isPremium(learnerId: string): Promise<boolean> {
        const premiumUntil = await this.premiumUntil({ learnerId })
        return premiumUntil !== null && new Date(premiumUntil).getTime() > this.clock.now().getTime()
    }

    /** The parts of an Essentials lesson that need no Premium: the `essentialFreeParts` setting, else Opening alone. */
    essentialFreeParts(): EssentialPartsList {
        return essentialFreePartsOf(this.options)
    }

    /** The parts of an Essentials lesson a learner may read, given whether they hold Premium (known by the caller already). */
    openEssentialParts(isPremium: boolean): EssentialPartsList {
        return openEssentialPartsOf(this.essentialFreeParts(), isPremium)
    }

    /**
     * Whether the learner may read one part of an Essentials lesson: a free part by anyone, every part with Premium. The one
     * question the lesson view, the relay doors and the AI tutor ask, so the free and Premium split lives here and nowhere else.
     */
    async mayReadEssentialPart(learnerId: string, part: string): Promise<boolean> {
        return new Set<string>(this.essentialFreeParts()).has(part) || (await this.isPremium(learnerId))
    }

    /** Grants a verified paid term, extending a future end and starting an expired term at confirmation. */
    grant(params: GrantPremiumParams): Promise<Entitlement> {
        return this.entityManager.transaction((manager) => this.grantWith(manager, params))
    }

    /**
     * Development only: grants a term with no purchase, confirmed now, so a test learner can open the Premium screens. It is
     * refused ENTITLEMENT_DEV_GRANT_DISABLED unless the environment enables it; no door calls it, only `cli entitlement dev-grant`.
     */
    devGrant(params: DevGrantParams): Promise<Entitlement> {
        if (this.options.devGrant !== true) throw new EntitlementError({ code: EntitlementErrorCode.DevGrantDisabled })
        return this.grant({ learnerId: params.learnerId, term: params.term, confirmedAt: this.clock.now() })
    }

    /**
     * Grants a verified paid term through the caller's transaction: the purchase settlement passes its own manager, so the
     * paid mark, the grant and the EntitlementGrantedEvent outbox row commit together or not at all.
     */
    async grantWith(manager: EntityManager, params: GrantPremiumParams): Promise<Entitlement> {
        const entitlement = await this.applyGrant(manager, params)
        if (this.bus !== undefined) {
            const confirmedAt = params.confirmedAt.toISOString()
            const dedupeKey = `entitlement.granted:${entitlement.learnerId}:${entitlement.updatedAt}`
            const event = EntitlementGrantedEvent.create(
                {
                    learnerId: entitlement.learnerId,
                    entitlementId: entitlement.learnerId,
                    term: params.term,
                    startsAt: confirmedAt,
                    endsAt: entitlement.premiumUntil,
                    changedAt: entitlement.updatedAt,
                },
                dedupeKey,
            )
            await this.bus.publish(event, manager, dedupeKey)
        }
        return entitlement
    }

    /**
     * Rebuilds the learner's Premium end from the paid terms that still stand, through the caller's transaction: the stored
     * end is dropped and every standing grant is replayed in confirmation order with the same calendar arithmetic as the
     * grant, so removing one term shifts every later extension by exactly that term and touches no other. With no standing
     * grant the entitlement ends now. Publishes EntitlementRevokedEvent, with the end that still stands, in the same transaction.
     */
    async rebuildWith(manager: EntityManager, params: RebuildPremiumParams): Promise<Entitlement> {
        const previous = await manager.findOne(EntitlementEntity, {
            where: { learnerId: params.learnerId },
            lock: { mode: "pessimistic_write" },
        })
        await manager.delete(EntitlementEntity, { learnerId: params.learnerId })
        let rebuilt: Entitlement | null = null
        await eachInOrder(params.grants, async (grant) => {
            rebuilt = await this.applyGrant(manager, { learnerId: params.learnerId, ...grant }, previous?.updatedAt)
        })
        const now = this.clock.now()
        let entitlement: Entitlement
        if (rebuilt !== null) {
            entitlement = rebuilt
        } else {
            const changedAt = nextChangeAt(now, [previous?.updatedAt])
            await manager.upsert(
                EntitlementEntity,
                { learnerId: params.learnerId, premiumUntil: now, updatedAt: changedAt },
                ["learnerId"],
            )
            entitlement = {
                learnerId: params.learnerId,
                premiumUntil: now.toISOString(),
                updatedAt: changedAt.toISOString(),
            }
        }
        if (this.bus !== undefined) {
            const revokedAt = now.toISOString()
            const dedupeKey = `entitlement.revoked:${entitlement.learnerId}:${entitlement.updatedAt}`
            const event = EntitlementRevokedEvent.create(
                {
                    learnerId: entitlement.learnerId,
                    entitlementId: entitlement.learnerId,
                    revokedAt,
                    reason: null,
                    endsAt: entitlement.premiumUntil,
                    term: params.revokedTerm,
                    changedAt: entitlement.updatedAt,
                },
                dedupeKey,
            )
            await this.bus.publish(event, manager, dedupeKey)
        }
        return entitlement
    }

    /** Applies one calendar term extension inside the caller's transaction without emitting a bus event, dated after `previousChangeAt`. */
    private async applyGrant(
        manager: EntityManager,
        params: GrantPremiumParams,
        previousChangeAt?: Date,
    ): Promise<Entitlement> {
        const months = params.term === "monthly" ? 1 : 12
        const existing = await manager.findOne(EntitlementEntity, {
            where: { learnerId: params.learnerId },
            lock: { mode: "pessimistic_write" },
        })
        const base =
            existing !== null && existing.premiumUntil.getTime() > params.confirmedAt.getTime()
                ? existing.premiumUntil
                : params.confirmedAt
        const premiumUntil = addUtcMonths(base, months)
        const changedAt = nextChangeAt(this.clock.now(), [existing?.updatedAt, previousChangeAt])
        await manager.upsert(
            EntitlementEntity,
            { learnerId: params.learnerId, premiumUntil, updatedAt: changedAt },
            ["learnerId"],
        )
        return {
            learnerId: params.learnerId,
            premiumUntil: premiumUntil.toISOString(),
            updatedAt: changedAt.toISOString(),
        }
    }
}
