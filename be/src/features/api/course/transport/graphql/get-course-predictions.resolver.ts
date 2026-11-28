import { Args, Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetCoursePredictionsQuery } from "../../application/get-course-predictions.query"
import { CourseLessonInput } from "./dto/course-lesson.input"
import { CoursePredictionsType } from "./dto/course-prediction.type"

@Resolver()
/** GraphQL door of the predictions of one lab's cases; its own query so the lesson query stays under the field cap. */
export class GetCoursePredictionsResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Reads the question and options of every case that asks a prediction, what the learner chose and, once a case ran, its real outcome. */
    @Query(() => CoursePredictionsType, {
        name: "courseCasePredictions",
        description:
            "The prediction of each case of a lab that asks one: question, options and the learner's choice; answer and why only once that case ran. COURSE_LESSON_NOT_FOUND, COURSE_PREMIUM_REQUIRED.",
    })
    async courseCasePredictions(
        @CurrentPrincipal() identity: IdentityPrincipal,
        @Args("input") input: CourseLessonInput,
    ): Promise<CoursePredictionsType> {
        return this.queryBus.execute(
            new GetCoursePredictionsQuery({
                request: { lessonId: input.lessonId, locale: input.locale },
                principal: { id: identity.subject, role: "authenticated" },
            }),
        )
    }
}
