import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { RelayResultsProjection } from "@modules/projections/relay-results"
import { RecordHarnessResultCommand } from "./record-harness-result.command"

@CommandHandler(RecordHarnessResultCommand)
/** Hands a /harness result to `RelayResultsProjection`. */
export class RecordHarnessResultHandler extends ICQRSHandler<RecordHarnessResultCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: RelayResultsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecordHarnessResultCommand): Promise<void> {
        return this.projection.recomputeHarnessResult({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
