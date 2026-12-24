import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CareerCourseLabProjection } from "@modules/projections/career-content"
import { RecomputeCareerCourseLabCommand } from "./recompute-course-lab.command"

@CommandHandler(RecomputeCareerCourseLabCommand)
/** Hands a course lab published event to the career database's `CareerCourseLabProjection`. */
export class RecomputeCareerCourseLabHandler extends ICQRSHandler<RecomputeCareerCourseLabCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CareerCourseLabProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCareerCourseLabCommand): Promise<void> {
        return this.projection.recomputeCourseLab({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
