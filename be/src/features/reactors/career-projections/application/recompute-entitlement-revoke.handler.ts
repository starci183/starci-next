import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CareerEntitlementsProjection } from "@modules/projections/career-entitlements"
import { RecomputeCareerEntitlementRevokeCommand } from "./recompute-entitlement-revoke.command"

@CommandHandler(RecomputeCareerEntitlementRevokeCommand)
/** Hands an entitlement revoked event to the career database's `CareerEntitlementsProjection`. */
export class RecomputeCareerEntitlementRevokeHandler extends ICQRSHandler<RecomputeCareerEntitlementRevokeCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: CareerEntitlementsProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeCareerEntitlementRevokeCommand): Promise<void> {
        return this.projection.recomputeWindow({
            learnerId: command.params.request.payload.learnerId,
            until: command.params.request.payload.revokedAt,
            sourceEventId: command.params.request.eventId,
        })
    }
}
