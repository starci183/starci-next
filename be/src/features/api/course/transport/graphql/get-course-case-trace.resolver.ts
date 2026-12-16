import { Args, Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetCourseCaseTraceQuery } from "../../application/get-course-case-trace.query"
import { CourseCaseTraceType } from "./dto/course-case-trace.type"
import { CourseCaseTraceInput } from "./dto/course-lesson.input"

@Resolver()
/** GraphQL door of "What just happened": the timeline of the newest red run of a case, apart from the lesson and the cases doors. */
export class GetCourseCaseTraceResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Reads the timeline the learner's machine uploaded with the case's newest red run; null when there is none. Practice on the learner's machine, never proof. */
    @Query(() => CourseCaseTraceType, {
        name: "courseCaseTrace",
        nullable: true,
    })
    async courseCaseTrace(
        @CurrentPrincipal() identity: IdentityPrincipal,
        @Args("input") input: CourseCaseTraceInput,
    ): Promise<CourseCaseTraceType | null> {
        return this.queryBus.execute(
            new GetCourseCaseTraceQuery({
                request: { lessonId: input.lessonId, caseId: input.caseId },
                principal: { id: identity.subject, role: "authenticated" },
            }),
        )
    }
}
