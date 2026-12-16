import { QueryHandler } from "@nestjs/cqrs"
import { AttemptProgressService } from "@modules/domain/attempt"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import type { LessonProgressWithReads } from "./get-lesson-progress.contracts"
import { GetLessonProgressQuery } from "./get-lesson-progress.query"

@QueryHandler(GetLessonProgressQuery)
/** Answers the progress of the learner who asks in one lesson. */
export class GetLessonProgressHandler extends ICQRSHandler<GetLessonProgressQuery, LessonProgressWithReads> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly progress: AttemptProgressService,
    ) {
        super(logger)
    }

    protected override process(query: GetLessonProgressQuery): Promise<LessonProgressWithReads> {
        return this.progress.progressWithReads(
            query.params.principal.id,
            query.params.request.lessonId,
            query.params.request.locale,
        )
    }
}
