import { CommandHandler } from "@nestjs/cqrs"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { ProfileExperienceProjection } from "@modules/projections/profile-experience"
import { RecomputeProfileExperienceCommand } from "./recompute-profile-experience.command"

@CommandHandler(RecomputeProfileExperienceCommand)
/** Hands an experience change event to `ProfileExperienceProjection`. */
export class RecomputeProfileExperienceHandler extends ICQRSHandler<RecomputeProfileExperienceCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly projection: ProfileExperienceProjection,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeProfileExperienceCommand): Promise<void> {
        return this.projection.recomputeItem({
            ...command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
