import { Command } from "@nestjs/cqrs"
import type { AccountDisabledPayload } from "@modules/events/identity"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeLearningDisabledAccountCommand`. */
export interface RecomputeLearningDisabledAccountRequest {
    /** Validated payload of the account disabled event. */
    readonly payload: AccountDisabledPayload
    /** Source event identifier recorded on the projection row. */
    readonly eventId: string
}

/** Recomputes the `core` database's copy of an account's standing after `identity.account-disabled`. */
export class RecomputeLearningDisabledAccountCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeLearningDisabledAccountRequest>) {
        super()
    }
}
