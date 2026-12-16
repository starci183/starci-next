import { Args, Mutation, Resolver } from "@nestjs/graphql"
import type { CommandBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectCommandBus } from "@modules/platform/cqrs"
import { PredictCourseCaseCommand } from "../../application/predict-course-case.command"
import { PredictCourseCaseInput } from "./dto/course-lesson.input"
import { CoursePredictedType } from "./dto/course-prediction.type"

@Resolver()
/** GraphQL door that stores the learner's prediction of a case before its first run. */
export class PredictCourseCaseResolver {
    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Stores the option chosen (or the skip) for an open case that has not run; the first answer stays. */
    @Mutation(() => CoursePredictedType, {
        name: "predictCourseCase",
    })
    async predictCourseCase(
        @CurrentPrincipal() identity: IdentityPrincipal,
        @Args("input") input: PredictCourseCaseInput,
    ): Promise<CoursePredictedType> {
        return this.commandBus.execute(
            new PredictCourseCaseCommand({
                request: { lessonId: input.lessonId, caseId: input.caseId, optionId: input.optionId ?? null },
                principal: { id: identity.subject, role: "authenticated" },
            }),
        )
    }
}
