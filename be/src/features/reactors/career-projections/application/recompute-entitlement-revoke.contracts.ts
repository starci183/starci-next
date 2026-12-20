import { EntitlementRevokedEvent, type EntitlementRevokedPayload } from "@modules/events/commerce"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `commerce.entitlement-revoked` to its bus definition, for the career projection. */
export class CareerEntitlementRevokedMessage {
    static readonly eventName = "commerce.entitlement-revoked"
    static readonly definition: EventParser<EntitlementRevokedPayload> = EntitlementRevokedEvent
}
