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
