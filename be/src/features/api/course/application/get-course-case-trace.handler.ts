import { QueryHandler } from "@nestjs/cqrs"
import { CourseCaseService, type CourseCaseTraceView } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetCourseCaseTraceQuery } from "./get-course-case-trace.query"

@QueryHandler(GetCourseCaseTraceQuery)
/** Answers the timeline of the newest red run of one case ("What just happened"), or null when the machine uploaded none. Its own read, never part of the lesson door. */
export class GetCourseCaseTraceHandler extends ICQRSHandler<GetCourseCaseTraceQuery, CourseCaseTraceView | null> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly cases: CourseCaseService,
    ) {
        super(logger)
    }

    protected override process(query: GetCourseCaseTraceQuery): Promise<CourseCaseTraceView | null> {
        return this.cases.caseTrace(query.params.principal.id, query.params.request.lessonId, query.params.request.caseId)
    }
}
