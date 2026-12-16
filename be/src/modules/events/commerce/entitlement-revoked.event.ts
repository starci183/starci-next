import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadString,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Payload emitted when a learner's premium entitlement is revoked or expires. */
export interface EntitlementRevokedPayload {
    readonly learnerId: string
    readonly entitlementId: string
    readonly revokedAt: string
    readonly reason: string | null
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
            }
        },
    })
