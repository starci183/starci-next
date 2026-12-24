import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadString,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Payload emitted when a learner's premium entitlement is revoked or expires. */
export interface EntitlementRevokedPayload {
    /** Id of the learner whose entitlement ended. */
    readonly learnerId: string
    /** Id of the entitlement record that is revoked, matching the grant event it refers to. */
    readonly entitlementId: string
    /** When the entitlement was revoked or expired, as an ISO-8601 timestamp. */
    readonly revokedAt: string
    /** Free-text reason the entitlement ended, or null when none was recorded. */
    readonly reason: string | null
    /** When the Premium that still stands after the revocation ends. Null from a publisher that sends none: Premium ended at `revokedAt`. */
    readonly endsAt?: string | null
    /** The plan of the order that was taken back. Null from a publisher that sends none. */
    readonly term?: string | null
    /** Commerce's own order of the learner's changes: a later change has a later instant. Null from a publisher that sends none. */
    readonly changedAt?: string | null
}

/** Domain event published by commerce when a learner entitlement is revoked. */
export const EntitlementRevokedEvent: EventDefinition<EntitlementRevokedPayload> =
    defineEvent<EntitlementRevokedPayload>({
        topic: "commerce.entitlement-revoked",
        version: 1,
        parse: (raw: unknown): EntitlementRevokedPayload => {
            const record = requirePayloadRecord(raw, "EntitlementRevokedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                entitlementId: requirePayloadString(record, "entitlementId"),
                revokedAt: requirePayloadString(record, "revokedAt"),
                reason: optionalPayloadString(record, "reason", true),
                endsAt: optionalPayloadString(record, "endsAt"),
                term: optionalPayloadString(record, "term"),
                changedAt: optionalPayloadString(record, "changedAt"),
            }
        },
    })

/** Wire contract payload for `entitlement.revoked` v1. */
export interface EntitlementRevokedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Entitlement identifier. */
    readonly entitlementId: string
    /** ISO-8601 revocation timestamp. */
    readonly revokedAt: string
    /** Optional revocation reason. */
    readonly reason?: string
    /** Optional ISO-8601 end of the Premium that still stands. */
    readonly endsAt?: string
    /** Optional plan of the order that was taken back. */
    readonly term?: string
    /** Optional ISO-8601 instant that orders the learner's changes. */
    readonly changedAt?: string
}

/** Typed contract class for `entitlement.revoked` v1. */
export class EntitlementRevokedContractEvent {
    /** Canonical event name listed in `be/contracts/commerce/events.json`. */
    static readonly eventName = "entitlement.revoked"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated entitlement revocation payload. */
        readonly payload: EntitlementRevokedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: EntitlementRevokedWirePayload): EntitlementRevokedContractEvent {
        return new EntitlementRevokedContractEvent(payload)
    }
}
