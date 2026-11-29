import { Query } from "@nestjs/cqrs"
import type { CourseConceptGraphView } from "@modules/domain/course"
import type { ExecuteParams } from "@modules/platform/cqrs"

/** Asks for the Essentials concept graph (the catalog's bubble roadmap), for the signed-in learner. */
export class GetCourseConceptGraphQuery extends Query<CourseConceptGraphView> {
    constructor(readonly params: ExecuteParams<Record<string, never>>) {
        super()
    }
}
