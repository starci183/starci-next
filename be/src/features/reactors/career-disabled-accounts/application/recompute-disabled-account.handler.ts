import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CareerDisabledAccountsProjection } from "@modules/projections/career-disabled-accounts"
import { RecomputeCareerDisabledAccountCommand } from "./recompute-disabled-account.command"

@CommandHandler(RecomputeCareerDisabledAccountCommand)
/** Hands an account disabled event to `CareerDisabledAccountsProjection` of the `career` database. */
export class RecomputeCareerDisabledAccountHandler extends ICQRSHandler<RecomputeCareerDisabledAccountCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CareerDisabledAccountsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCareerDisabledAccountCommand): Promise<void> {
        return this.projection.recomputeAccount({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
