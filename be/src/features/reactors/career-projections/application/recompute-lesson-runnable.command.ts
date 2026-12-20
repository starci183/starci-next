import { Command } from "@nestjs/cqrs"
import type { LessonRunnablePublishedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeCareerLessonRunnableCommand`. */
export interface RecomputeCareerLessonRunnableRequest {
    /** Validated payload of the runnable lesson published event. */
    readonly payload: LessonRunnablePublishedPayload
    /** Source event identifier recorded on the projection row. */
    readonly eventId: string
}

/** Recomputes the career database's copy of a live runnable lesson after `learning.lesson-runnable-published`, in `career-worker`. */
export class RecomputeCareerLessonRunnableCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeCareerLessonRunnableRequest>) {
        super()
    }
}
