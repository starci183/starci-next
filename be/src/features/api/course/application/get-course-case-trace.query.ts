import { Query } from "@nestjs/cqrs"
import type { CourseCaseTraceView } from "@modules/domain/course"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { GetCourseCaseTraceRequest } from "./course.contracts"

/** Asks for the timeline of the newest red run of one case of the signed-in learner. */
export class GetCourseCaseTraceQuery extends Query<CourseCaseTraceView | null> {
    constructor(readonly params: ExecuteParams<GetCourseCaseTraceRequest>) {
        super()
    }
}
