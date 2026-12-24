import { CommandHandler } from "@nestjs/cqrs"
import { StreakService } from "@modules/domain/streak"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { CountProjectRunCommand } from "./count-project-run.command"

@CommandHandler(CountProjectRunCommand)
/** Hands an accepted project run to `StreakService`, where the run reference is the action id: a run delivered twice counts once. */
export class CountProjectRunHandler extends ICQRSHandler<CountProjectRunCommand, void> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly streak: StreakService,
    ) {
        super(logger)
    }

    protected override process(command: CountProjectRunCommand): Promise<void> {
        return this.streak.recordProjectRun(command.params.request.payload)
    }
}
