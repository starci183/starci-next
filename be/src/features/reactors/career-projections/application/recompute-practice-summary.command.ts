import { Command } from "@nestjs/cqrs"
import type { PracticeUpdatedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputePracticeSummaryCommand`. */
export interface RecomputePracticeSummaryRequest {
    /** Validated payload of the practice update event. */
    readonly payload: PracticeUpdatedPayload
    /** Source event identifier used for projection idempotency. */
    readonly eventId: string
}

/** Recomputes the local practice summary projection in `career-worker`. */
export class RecomputePracticeSummaryCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputePracticeSummaryRequest>) {
        super()
    }
}
