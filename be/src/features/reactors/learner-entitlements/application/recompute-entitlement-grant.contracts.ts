import { EntitlementGrantedEvent, type EntitlementGrantedPayload } from "@modules/events/commerce"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `commerce.entitlement-granted` to its bus definition. */
export class EntitlementGrantedMessage {
    static readonly eventName = "commerce.entitlement-granted"
    static readonly definition: EventParser<EntitlementGrantedPayload> = EntitlementGrantedEvent
}
