import { CommandHandler } from "@nestjs/cqrs"
import { HarnessExperienceService } from "@modules/domain/career"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { RecordProvedHarnessBuildCommand } from "./record-proved-harness-build.command"

@CommandHandler(RecordProvedHarnessBuildCommand)
/** Hands a proved harness build to `HarnessExperienceService`. */
export class RecordProvedHarnessBuildHandler extends ICQRSHandler<RecordProvedHarnessBuildCommand, boolean> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly experiences: HarnessExperienceService,
    ) {
        super(logger)
    }

    protected override process(command: RecordProvedHarnessBuildCommand): Promise<boolean> {
        return this.experiences.record(command.params.request.payload)
    }
}
