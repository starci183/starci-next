import { Command } from "@nestjs/cqrs"
import type { CareerProjectRunAcceptedPayload } from "@modules/events/career"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `CountProjectRunCommand`. */
export interface CountProjectRunRequest {
    /** Validated payload of the accepted project run event. */
    readonly payload: CareerProjectRunAcceptedPayload
    /** Id of the delivered event. */
    readonly eventId: string
}

/** Counts one accepted project run for the learner's daily streak. */
export class CountProjectRunCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<CountProjectRunRequest>) {
        super()
    }
}
