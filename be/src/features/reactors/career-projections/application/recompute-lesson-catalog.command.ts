import { Command } from "@nestjs/cqrs"
import type { LessonCatalogUpdatedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeLessonCatalogCommand`. */
export interface RecomputeLessonCatalogRequest {
    /** Validated payload of the lesson catalog update event. */
    readonly payload: LessonCatalogUpdatedPayload
    /** Source event identifier used for projection idempotency. */
    readonly eventId: string
}

/** Recomputes the local lesson catalog projection in `career-worker`. */
export class RecomputeLessonCatalogCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeLessonCatalogRequest>) {
        super()
    }
}
