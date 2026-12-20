import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CareerContentProjection } from "@modules/projections/career-content"
import { RecomputeCareerLessonRunnableCommand } from "./recompute-lesson-runnable.command"

@CommandHandler(RecomputeCareerLessonRunnableCommand)
/** Hands a runnable lesson published event to the career database's `CareerContentProjection`. */
export class RecomputeCareerLessonRunnableHandler extends ICQRSHandler<RecomputeCareerLessonRunnableCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CareerContentProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCareerLessonRunnableCommand): Promise<void> {
        return this.projection.recomputeLessonRunnable({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
