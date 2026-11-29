import { QueryHandler } from "@nestjs/cqrs"
import { CourseCatalogService, type CourseConceptGraphView } from "@modules/domain/course"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetCourseConceptGraphQuery } from "./get-course-concept-graph.query"

@QueryHandler(GetCourseConceptGraphQuery)
/** Answers the concept graph of the Essentials catalog: free for every signed-in learner, like the catalog, and no lab content in it. */
export class GetCourseConceptGraphHandler extends ICQRSHandler<GetCourseConceptGraphQuery, CourseConceptGraphView> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly catalog: CourseCatalogService,
    ) {
        super(logger)
    }

    protected override process(): Promise<CourseConceptGraphView> {
        return this.catalog.conceptGraph()
    }
}
