import { CommandHandler } from "@nestjs/cqrs"
import { AttemptProgressService } from "@modules/domain/attempt"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { ClaimGuestProgressCommand } from "./claim-guest-progress.command"
import type { ClaimGuestProgressResult } from "./claim-guest-progress.contracts"

@CommandHandler(ClaimGuestProgressCommand)
/**
 * Merges the answers and the read sections a guest kept on the device into the learner who just signed in.
 */
export class ClaimGuestProgressHandler extends ICQRSHandler<ClaimGuestProgressCommand, ClaimGuestProgressResult> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly progress: AttemptProgressService,
    ) {
        super(logger)
    }

    protected override process(command: ClaimGuestProgressCommand): Promise<ClaimGuestProgressResult> {
        return this.progress.claimGuestProgress(
            command.params.principal.id,
            command.params.request.answers,
            command.params.request.sections,
        )
    }
}
