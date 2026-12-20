import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CareerContentProjection } from "@modules/projections/career-content"
import { RecomputeCareerHarnessPackCommand } from "./recompute-harness-pack.command"

@CommandHandler(RecomputeCareerHarnessPackCommand)
/** Hands a harness pack published event to the career database's `CareerContentProjection`. */
export class RecomputeCareerHarnessPackHandler extends ICQRSHandler<RecomputeCareerHarnessPackCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CareerContentProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCareerHarnessPackCommand): Promise<void> {
        return this.projection.recomputeHarnessPack({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
