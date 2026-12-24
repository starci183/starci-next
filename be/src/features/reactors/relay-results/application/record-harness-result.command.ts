import { Command } from "@nestjs/cqrs"
import type { HarnessResultRecordedPayload } from "@modules/events/career"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecordHarnessResultCommand`. */
export interface RecordHarnessResultRequest {
    /** Validated payload of `career.harness-result-recorded`. */
    readonly payload: HarnessResultRecordedPayload
    /** Id of the event that carries it. */
    readonly eventId: string
}

/** Writes one /harness result of a learner into learning's own copy. */
export class RecordHarnessResultCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecordHarnessResultRequest>) {
        super()
    }
}
