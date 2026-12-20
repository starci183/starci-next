import { Command } from "@nestjs/cqrs"
import type { HarnessPackPublishedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeCareerHarnessPackCommand`. */
export interface RecomputeCareerHarnessPackRequest {
    /** Validated payload of the harness pack published event. */
    readonly payload: HarnessPackPublishedPayload
    /** Source event identifier recorded on the projection row. */
    readonly eventId: string
}

/** Recomputes the career database's copy of a live harness tarball after `learning.harness-pack-published`, in `career-worker`. */
export class RecomputeCareerHarnessPackCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeCareerHarnessPackRequest>) {
        super()
    }
}
