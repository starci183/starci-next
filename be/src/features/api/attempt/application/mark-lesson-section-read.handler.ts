import { CommandHandler } from "@nestjs/cqrs"
import { AttemptProgressService } from "@modules/domain/attempt"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { MarkLessonSectionReadCommand } from "./mark-lesson-section-read.command"

@CommandHandler(MarkLessonSectionReadCommand)
/** Records that the learner read a section they may read; marking again changes nothing. A locked or unknown section is refused. */
export class MarkLessonSectionReadHandler extends ICQRSHandler<MarkLessonSectionReadCommand, ReadonlyArray<string>> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly progress: AttemptProgressService,
    ) {
        super(logger)
    }

    protected override process(command: MarkLessonSectionReadCommand): Promise<ReadonlyArray<string>> {
        return this.progress.markSectionReadForLearner(
            command.params.principal.id,
            command.params.request.lessonId,
            command.params.request.sectionId,
        )
    }
}
