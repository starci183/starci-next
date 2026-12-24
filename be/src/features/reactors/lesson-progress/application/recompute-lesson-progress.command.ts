import { Command } from "@nestjs/cqrs"
import type { LessonProgressChangedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeLessonProgressCommand`. */
export interface RecomputeLessonProgressRequest {
    /** Validated payload of the lesson progress event. */
    readonly payload: LessonProgressChangedPayload
    /** Source event identifier stored with the projection rows. */
    readonly eventId: string
}

/** Answers how many experience items changed. Recomputes the proof projection of one learner in one lesson in career-worker. */
export class RecomputeLessonProgressCommand extends Command<number> {
    constructor(readonly params: PublicExecuteParams<RecomputeLessonProgressRequest>) {
        super()
    }
}
