import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadString,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Payload emitted when a learner is granted an active premium entitlement. */
export interface EntitlementGrantedPayload {
    readonly learnerId: string
    readonly entitlementId: string
    readonly term: string
    readonly startsAt: string
    readonly endsAt: string | null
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
