import { Command } from "@nestjs/cqrs"
import type { CourseLabPublishedPayload } from "@modules/events/learning"
import type { PublicExecuteParams } from "@modules/platform/cqrs"

/** Request carried by `RecomputeCareerCourseLabCommand`. */
export interface RecomputeCareerCourseLabRequest {
    /** Validated payload of the course lab published event. */
    readonly payload: CourseLabPublishedPayload
    /** Source event identifier recorded on the projection row. */
    readonly eventId: string
}

/** Recomputes the career database's copy of a live lab after `learning.course-lab-published`, in `career-worker`. */
export class RecomputeCareerCourseLabCommand extends Command<void> {
    constructor(readonly params: PublicExecuteParams<RecomputeCareerCourseLabRequest>) {
        super()
    }
}
