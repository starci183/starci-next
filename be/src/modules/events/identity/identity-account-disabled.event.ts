import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadString,
    requirePayloadBoolean,
    requirePayloadCount,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Payload emitted when an account is disabled or enabled again. It names the account by id only, and gives no reason. */
export interface AccountDisabledPayload {
    /** Id of the account. */
    readonly accountId: string
    /** Counts the announcements of this account from 1; a consumer keeps the highest one, whatever the order they arrive in. */
    readonly revision: number
    /** True when the account is disabled, false when it stands again. */
    readonly disabled: boolean
    /** The UTC instant a ban ends by itself, or null when it has no end. */
    readonly disabledUntil: string | null
}

/** Domain event published by identity when an account is disabled or enabled again. */
export const AccountDisabledEvent: EventDefinition<AccountDisabledPayload> = defineEvent<AccountDisabledPayload>({
    topic: "identity.account-disabled",
    version: 1,
    parse: (raw: unknown): AccountDisabledPayload => {
        const record = requirePayloadRecord(raw, "AccountDisabledPayload")
        return {
            accountId: requirePayloadString(record, "accountId"),
            revision: requirePayloadCount(record, "revision"),
            disabled: requirePayloadBoolean(record, "disabled"),
            disabledUntil: optionalPayloadString(record, "disabledUntil"),
        }
    },
})

/** Wire contract payload for `identity.account-disabled` v1. */
export interface AccountDisabledWirePayload {
    /** Account identifier. */
    readonly accountId: string
    /** The number of this announcement of the account, from 1. */
    readonly revision: number
    /** Whether the account is disabled. */
    readonly disabled: boolean
    /** When the ban ends by itself, ISO-8601 UTC; absent when it has no end. */
    readonly disabledUntil?: string
}

/** Typed contract class for `identity.account-disabled` v1. */
export class AccountDisabledContractEvent {
    /** Canonical event name listed in `be/contracts/identity/events.json`. */
    static readonly eventName = "identity.account-disabled"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated account standing payload. */
        readonly payload: AccountDisabledWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: AccountDisabledWirePayload): AccountDisabledContractEvent {
        return new AccountDisabledContractEvent(payload)
    }
}
