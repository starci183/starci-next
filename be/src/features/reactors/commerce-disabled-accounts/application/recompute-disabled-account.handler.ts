import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CommerceDisabledAccountsProjection } from "@modules/projections/commerce-disabled-accounts"
import { RecomputeCommerceDisabledAccountCommand } from "./recompute-disabled-account.command"

@CommandHandler(RecomputeCommerceDisabledAccountCommand)
/** Hands an account disabled event to `CommerceDisabledAccountsProjection` of the `commerce` database. */
export class RecomputeCommerceDisabledAccountHandler extends ICQRSHandler<RecomputeCommerceDisabledAccountCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CommerceDisabledAccountsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCommerceDisabledAccountCommand): Promise<void> {
        return this.projection.recomputeAccount({
            payload: command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
