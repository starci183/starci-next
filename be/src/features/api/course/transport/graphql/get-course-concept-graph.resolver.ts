import { Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetCourseConceptGraphQuery } from "../../application/get-course-concept-graph.query"
import { CourseConceptGraphType } from "./dto/course-concept-graph.type"

@Resolver()
/** GraphQL door of the Essentials concept graph for the signed-in learner; reading it is free, like the catalog. */
export class GetCourseConceptGraphResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Reads the concept graph: its clusters and its bubbles, each bubble joined to its lesson, course and lab availability. */
    @Query(() => CourseConceptGraphType, {
        name: "courseConceptGraph",
    })
    async courseConceptGraph(@CurrentPrincipal() identity: IdentityPrincipal): Promise<CourseConceptGraphType> {
        return this.queryBus.execute(
            new GetCourseConceptGraphQuery({ request: {}, principal: { id: identity.subject, role: "authenticated" } }),
        )
    }
}
