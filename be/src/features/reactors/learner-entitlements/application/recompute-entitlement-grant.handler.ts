import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { LearnerEntitlementsProjection } from "@modules/projections/learner-entitlements"
import { RecomputeEntitlementGrantCommand } from "./recompute-entitlement-grant.command"

@CommandHandler(RecomputeEntitlementGrantCommand)
/** Hands an entitlement granted event to `LearnerEntitlementsProjection`. */
export class RecomputeEntitlementGrantHandler extends ICQRSHandler<RecomputeEntitlementGrantCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: LearnerEntitlementsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeEntitlementGrantCommand): Promise<void> {
        return this.projection.recomputeGrant({
            ...command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
