import { AccountDisabledEvent, type AccountDisabledPayload } from "@modules/events/identity"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `identity.account-disabled` to its bus definition, as commerce-worker consumes it. */
export class CommerceAccountDisabledMessage {
    static readonly eventName = "identity.account-disabled"
    static readonly definition: EventParser<AccountDisabledPayload> = AccountDisabledEvent
}
