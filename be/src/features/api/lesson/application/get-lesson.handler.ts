import { QueryHandler } from "@nestjs/cqrs"
import { AttemptProgressService } from "@modules/domain/attempt"
import type { LessonView } from "@modules/domain/lesson"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetLessonQuery } from "./get-lesson.query"

@QueryHandler(GetLessonQuery)
/** Answers the public projection of one lesson for the learner who asked. */
export class GetLessonHandler extends ICQRSHandler<GetLessonQuery, LessonView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly progress: AttemptProgressService,
    ) {
        super(logger)
    }

    protected override process(query: GetLessonQuery): Promise<LessonView> {
        return this.progress.readLessonWithHints(
            query.params.request.id,
            query.params.request.locale,
            query.params.request.viewerId,
        )
    }
}
