import { QueryHandler } from "@nestjs/cqrs"
import { CourseCaseService, type CoursePredictionsView } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetCoursePredictionsQuery } from "./get-course-predictions.query"

@QueryHandler(GetCoursePredictionsQuery)
/** Answers the predictions of a lab's cases: the question and options now, the real outcome once a case ran. */
export class GetCoursePredictionsHandler extends ICQRSHandler<GetCoursePredictionsQuery, CoursePredictionsView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly cases: CourseCaseService,
    ) {
        super(logger)
    }

    protected override process(query: GetCoursePredictionsQuery): Promise<CoursePredictionsView> {
        return this.cases.predictions(
            query.params.principal.id,
            query.params.request.lessonId,
            query.params.request.locale,
        )
    }
}
