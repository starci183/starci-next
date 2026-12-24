import { Command } from "@nestjs/cqrs"
import type { AccountDisabledPayload } from "@modules/events/identity"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeCommerceDisabledAccountCommand`. */
export interface RecomputeCommerceDisabledAccountRequest {
    /** Validated payload of the account disabled event. */
    readonly payload: AccountDisabledPayload
    /** Source event identifier recorded on the projection row. */
    readonly eventId: string
}

/** Recomputes the `commerce` database's copy of an account's standing after `identity.account-disabled`. */
export class RecomputeCommerceDisabledAccountCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeCommerceDisabledAccountRequest>) {
        super()
    }
}
