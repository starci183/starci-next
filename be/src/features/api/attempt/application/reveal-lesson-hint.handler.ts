import { CommandHandler } from "@nestjs/cqrs"
import { AttemptProgressService } from "@modules/domain/attempt"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import type { LessonHintRevealed } from "./reveal-lesson-hint.contracts"
import { RevealLessonHintCommand } from "./reveal-lesson-hint.command"

@CommandHandler(RevealLessonHintCommand)
/**
 * Gives the hint of one scenario to a learner who asks for it before a red run, and records that they used it.
 */
export class RevealLessonHintHandler extends ICQRSHandler<RevealLessonHintCommand, LessonHintRevealed> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly progress: AttemptProgressService,
    ) {
        super(logger)
    }

    protected override process(command: RevealLessonHintCommand): Promise<LessonHintRevealed> {
        return this.progress.revealHintForLearner(
            command.params.principal.id,
            command.params.request.lessonId,
            command.params.request.scenarioId,
            command.params.request.locale,
        )
    }
}
