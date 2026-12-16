import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { PracticeSummaryProjection } from "@modules/projections/practice-summary"
import { RecomputePracticeSummaryCommand } from "./recompute-practice-summary.command"

@CommandHandler(RecomputePracticeSummaryCommand)
/** Hands a practice update event to `PracticeSummaryProjection`. */
export class RecomputePracticeSummaryHandler extends ICQRSHandler<RecomputePracticeSummaryCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: PracticeSummaryProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputePracticeSummaryCommand): Promise<void> {
        return this.projection.recomputeSummary({
            ...command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
