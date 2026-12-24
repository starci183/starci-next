import { Command } from "@nestjs/cqrs"
import type { LessonRunRecordedPayload } from "@modules/events/career"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecordLessonRunCommand`. */
export interface RecordLessonRunRequest {
    /** Validated payload of `career.lesson-run-recorded`. */
    readonly payload: LessonRunRecordedPayload
    /** Id of the event that carries it. */
    readonly eventId: string
}

/** Writes one lesson run result of a learner into learning's own copy. */
export class RecordLessonRunCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecordLessonRunRequest>) {
        super()
    }
}
