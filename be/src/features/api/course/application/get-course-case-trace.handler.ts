import { QueryHandler } from "@nestjs/cqrs"
import { CourseCaseService, type CourseCaseTraceView } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetCourseCaseTraceQuery } from "./get-course-case-trace.query"

@QueryHandler(GetCourseCaseTraceQuery)
/** Answers the timeline of the newest red run of one case ("Chuyện vừa xảy ra"), or null when the machine uploaded none. Its own read, never part of the lesson door. */
export class GetCourseCaseTraceHandler extends ICQRSHandler<GetCourseCaseTraceQuery, CourseCaseTraceView | null> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly cases: CourseCaseService,
    ) {
        super(logger)
    }

    protected override process(query: GetCourseCaseTraceQuery): Promise<CourseCaseTraceView | null> {
        const { principal, request } = query.params
        return this.cases.caseTrace(principal.id, request.lessonId, request.caseId)
    }
}
