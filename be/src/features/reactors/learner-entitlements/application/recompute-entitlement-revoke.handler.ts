import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { LearnerEntitlementsProjection } from "@modules/projections/learner-entitlements"
import { RecomputeEntitlementRevokeCommand } from "./recompute-entitlement-revoke.command"

@CommandHandler(RecomputeEntitlementRevokeCommand)
/** Hands an entitlement revoked event to `LearnerEntitlementsProjection`. */
export class RecomputeEntitlementRevokeHandler extends ICQRSHandler<RecomputeEntitlementRevokeCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: LearnerEntitlementsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeEntitlementRevokeCommand): Promise<void> {
        return this.projection.recomputeRevoke({
            ...command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
