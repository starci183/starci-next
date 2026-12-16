import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { LessonCatalogProjection } from "@modules/projections/lesson-catalog"
import { RecomputeLessonCatalogCommand } from "./recompute-lesson-catalog.command"

@CommandHandler(RecomputeLessonCatalogCommand)
/** Hands a lesson catalog update event to `LessonCatalogProjection`. */
export class RecomputeLessonCatalogHandler extends ICQRSHandler<RecomputeLessonCatalogCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: LessonCatalogProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeLessonCatalogCommand): Promise<void> {
        return this.projection.recomputeCatalog({
            ...command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
