import { Args, Mutation, Resolver } from "@nestjs/graphql"
import type { CommandBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectCommandBus } from "@modules/platform/cqrs"
import { OpenCourseHintCommand } from "../../application/open-course-hint.command"
import { OpenCourseHintInput } from "./dto/course-lesson.input"
import { CourseHintOpenedType } from "./dto/course-hint.type"

@Resolver()
/** GraphQL door that opens one hint level of a case for the signed-in learner. */
export class OpenCourseHintResolver {
    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Opens hint `level` of a case, one level at a time on an open case, and answers its text. */
    @Mutation(() => CourseHintOpenedType, {
        name: "openCourseHint",
    })
    async openCourseHint(
        @CurrentPrincipal() identity: IdentityPrincipal,
        @Args("input") input: OpenCourseHintInput,
    ): Promise<CourseHintOpenedType> {
        return this.commandBus.execute(
            new OpenCourseHintCommand({
                request: { lessonId: input.lessonId, caseId: input.caseId, level: input.level, locale: input.locale },
                principal: { id: identity.subject, role: "authenticated" },
            }),
        )
    }
}
