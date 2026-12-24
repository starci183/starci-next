import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CoreDisabledAccountsProjection } from "@modules/projections/core-disabled-accounts"
import { RecomputeLearningDisabledAccountCommand } from "./recompute-disabled-account.command"

@CommandHandler(RecomputeLearningDisabledAccountCommand)
/** Hands an account disabled event to `CoreDisabledAccountsProjection` of the `core` database. */
export class RecomputeLearningDisabledAccountHandler extends ICQRSHandler<RecomputeLearningDisabledAccountCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CoreDisabledAccountsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeLearningDisabledAccountCommand): Promise<void> {
        return this.projection.recomputeAccount({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
