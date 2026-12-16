import { isRecord } from "@modules/platform/primitives"
import type { PremiumTerm } from "./entitlement.contracts"

/** Payload published when a learner receives or extends a Premium entitlement. */
export interface EntitlementGrantedPayload {
    /** Stable dedupe key for idempotent downstream consumers. */
    readonly dedupeKey: string
    /** The learner whose entitlement changed. */
    readonly learnerId: string
    /** The granted Premium term. */
    readonly term: PremiumTerm
    /** The ISO-8601 instant when the entitlement ends. */
    readonly premiumUntil: string
    /** The ISO-8601 instant when the grant was confirmed. */
    readonly confirmedAt: string
}

/** Payload published when a learner's Premium entitlement is revoked or shortened after a void. */
export interface EntitlementRevokedPayload {
    /** Stable dedupe key for idempotent downstream consumers. */
    readonly dedupeKey: string
    /** The learner whose entitlement changed. */
    readonly learnerId: string
    /** The rebuilt ISO-8601 instant when the entitlement ends. */
    readonly premiumUntil: string
    /** The ISO-8601 instant when the revocation occurred. */
    readonly revokedAt: string
}

/** Event published inside the commerce transaction whenever a Premium entitlement is granted. */
export class EntitlementGrantedEvent {
    static readonly eventName = "commerce.entitlement.granted" as const
    static readonly version = 1 as const

    readonly eventName: typeof EntitlementGrantedEvent.eventName = EntitlementGrantedEvent.eventName
    readonly version: typeof EntitlementGrantedEvent.version = EntitlementGrantedEvent.version

    constructor(
        readonly eventId: string,
        readonly payload: EntitlementGrantedPayload,
    ) {}

    /** Builds a typed entitlement-granted event from its payload. */
    static create(payload: EntitlementGrantedPayload, eventId = payload.dedupeKey): EntitlementGrantedEvent {
        return new EntitlementGrantedEvent(eventId, payload)
    }

    /** Parses an untrusted envelope back into an EntitlementGrantedEvent, or null on mismatch. */
    static parse(envelope: unknown): EntitlementGrantedEvent | null {
        if (!isRecord(envelope) || envelope["eventName"] !== EntitlementGrantedEvent.eventName) return null
        const payload = envelope["payload"]
        if (!isRecord(payload)) return null
        const dedupeKey = payload["dedupeKey"]
        const learnerId = payload["learnerId"]
        const term = payload["term"]
        const premiumUntil = payload["premiumUntil"]
        const confirmedAt = payload["confirmedAt"]
        const eventId = envelope["eventId"]
        if (
            typeof eventId !== "string" ||
            typeof dedupeKey !== "string" ||
            typeof learnerId !== "string" ||
            (term !== "monthly" && term !== "yearly") ||
            typeof premiumUntil !== "string" ||
            typeof confirmedAt !== "string"
        ) {
            return null
        }
        return new EntitlementGrantedEvent(eventId, { dedupeKey, learnerId, term, premiumUntil, confirmedAt })
    }
}

/** Event published inside the commerce transaction whenever a Premium entitlement is revoked. */
export class EntitlementRevokedEvent {
    static readonly eventName = "commerce.entitlement.revoked" as const
    static readonly version = 1 as const

    readonly eventName: typeof EntitlementRevokedEvent.eventName = EntitlementRevokedEvent.eventName
    readonly version: typeof EntitlementRevokedEvent.version = EntitlementRevokedEvent.version

    constructor(
        readonly eventId: string,
        readonly payload: EntitlementRevokedPayload,
    ) {}

    /** Builds a typed entitlement-revoked event from its payload. */
    static create(payload: EntitlementRevokedPayload, eventId = payload.dedupeKey): EntitlementRevokedEvent {
        return new EntitlementRevokedEvent(eventId, payload)
    }

    /** Parses an untrusted envelope back into an EntitlementRevokedEvent, or null on mismatch. */
    static parse(envelope: unknown): EntitlementRevokedEvent | null {
        if (!isRecord(envelope) || envelope["eventName"] !== EntitlementRevokedEvent.eventName) return null
        const payload = envelope["payload"]
        if (!isRecord(payload)) return null
        const dedupeKey = payload["dedupeKey"]
        const learnerId = payload["learnerId"]
        const premiumUntil = payload["premiumUntil"]
        const revokedAt = payload["revokedAt"]
        const eventId = envelope["eventId"]
        if (
            typeof eventId !== "string" ||
            typeof dedupeKey !== "string" ||
            typeof learnerId !== "string" ||
            typeof premiumUntil !== "string" ||
            typeof revokedAt !== "string"
        ) {
            return null
        }
        return new EntitlementRevokedEvent(eventId, { dedupeKey, learnerId, premiumUntil, revokedAt })
    }
}
