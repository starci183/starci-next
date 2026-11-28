import { Query } from "@nestjs/cqrs"
import type { CoursePredictionsView } from "@modules/domain/course"
import type { ExecuteParams } from "@modules/platform/cqrs"
import type { GetCourseLessonRequest } from "./course.contracts"

/** Asks the prediction of every case of one lab that asks one, for the signed-in learner. */
export class GetCoursePredictionsQuery extends Query<CoursePredictionsView> {
    constructor(readonly params: ExecuteParams<GetCourseLessonRequest>) {
        super()
    }
}
