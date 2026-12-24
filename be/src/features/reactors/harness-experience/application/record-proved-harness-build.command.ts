import { Command } from "@nestjs/cqrs"
import type { HarnessBuildProvedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecordProvedHarnessBuildCommand`. */
export interface RecordProvedHarnessBuildRequest {
    /** Validated payload of `learning.harness-build-proved`. */
    readonly payload: HarnessBuildProvedPayload
    /** Id of the event that carries it. */
    readonly eventId: string
}

/** Makes the learner's CV item of a harness build learning says is proved. */
export class RecordProvedHarnessBuildCommand extends Command<boolean> {
    constructor(readonly params: PublicExecuteParams<RecordProvedHarnessBuildRequest>) {
        super()
    }
}
