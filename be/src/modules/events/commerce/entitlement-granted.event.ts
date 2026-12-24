import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadString,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Payload emitted when a learner is granted an active premium entitlement. */
export interface EntitlementGrantedPayload {
    /** Id of the learner who received the entitlement. */
    readonly learnerId: string
    /** Id of the entitlement record, shared with the revoke event so the two can be matched. */
    readonly entitlementId: string
    /** Code of the subscription term the entitlement covers. */
    readonly term: string
    /** When the entitlement starts, as an ISO-8601 timestamp. */
    readonly startsAt: string
    /** When the entitlement ends as an ISO-8601 timestamp, or null when it has no end date. */
    readonly endsAt: string | null
    /** Commerce's own order of the learner's changes: a later change has a later instant. Null from a publisher that sends none. */
    readonly changedAt?: string | null
}

/** Domain event published by commerce when a learner entitlement is granted. */
export const EntitlementGrantedEvent: EventDefinition<EntitlementGrantedPayload> =
    defineEvent<EntitlementGrantedPayload>({
        topic: "commerce.entitlement-granted",
        version: 1,
        parse: (raw: unknown): EntitlementGrantedPayload => {
            const record = requirePayloadRecord(raw, "EntitlementGrantedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                entitlementId: requirePayloadString(record, "entitlementId"),
                term: requirePayloadString(record, "term"),
                startsAt: requirePayloadString(record, "startsAt"),
                endsAt: optionalPayloadString(record, "endsAt"),
                changedAt: optionalPayloadString(record, "changedAt"),
            }
        },
    })

/** Wire contract payload for `entitlement.granted` v1. */
export interface EntitlementGrantedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Entitlement identifier. */
    readonly entitlementId: string
    /** Subscription term code. */
    readonly term: string
    /** ISO-8601 start timestamp. */
    readonly startsAt: string
    /** Optional ISO-8601 end timestamp. */
    readonly endsAt?: string
    /** Optional ISO-8601 instant that orders the learner's changes. */
    readonly changedAt?: string
}

/** Typed contract class for `entitlement.granted` v1. */
export class EntitlementGrantedContractEvent {
    /** Canonical event name listed in `be/contracts/commerce/events.json`. */
    static readonly eventName = "entitlement.granted"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated entitlement grant payload. */
        readonly payload: EntitlementGrantedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: EntitlementGrantedWirePayload): EntitlementGrantedContractEvent {
        return new EntitlementGrantedContractEvent(payload)
    }
}
