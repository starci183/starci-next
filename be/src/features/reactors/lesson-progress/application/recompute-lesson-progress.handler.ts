import { CommandHandler } from "@nestjs/cqrs"
import { EssentialsRegradeService } from "@modules/domain/career"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { RecomputeLessonProgressCommand } from "./recompute-lesson-progress.command"

@CommandHandler(RecomputeLessonProgressCommand)
/** Hands a lesson progress event to the career capability, which stores the proof and grades the items about that lesson again. */
export class RecomputeLessonProgressHandler extends ICQRSHandler<RecomputeLessonProgressCommand, number> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly regrades: EssentialsRegradeService,
    ) {
        super(logger)
    }

    protected override process(command: RecomputeLessonProgressCommand): Promise<number> {
        return this.regrades.takeProof({
            ...command.params.request.payload,
            sourceEventId: command.params.request.eventId,
        })
    }
}
