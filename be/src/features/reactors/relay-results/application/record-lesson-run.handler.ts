import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { RelayResultsProjection } from "@modules/projections/relay-results"
import { RecordLessonRunCommand } from "./record-lesson-run.command"

@CommandHandler(RecordLessonRunCommand)
/** Hands a lesson run result to `RelayResultsProjection`. */
export class RecordLessonRunHandler extends ICQRSHandler<RecordLessonRunCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: RelayResultsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecordLessonRunCommand): Promise<void> {
        return this.projection.recomputeLessonRun({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
