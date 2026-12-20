import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CareerEntitlementsProjection } from "@modules/projections/career-entitlements"
import { RecomputeCareerEntitlementGrantCommand } from "./recompute-entitlement-grant.command"

@CommandHandler(RecomputeCareerEntitlementGrantCommand)
/** Hands an entitlement granted event to the career database's `CareerEntitlementsProjection`. */
export class RecomputeCareerEntitlementGrantHandler extends ICQRSHandler<RecomputeCareerEntitlementGrantCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CareerEntitlementsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCareerEntitlementGrantCommand): Promise<void> {
        return this.projection.recomputeWindow({
            learnerId: command.params.request.payload.learnerId,
            until: command.params.request.payload.endsAt,
            sourceEventId: command.params.request.eventId,
        })
    }
}
