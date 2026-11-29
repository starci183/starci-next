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
        description:
            "The Essentials concept graph for the catalog's bubble roadmap: clusters[{id, name {vi, en}, free}] in drawing order (free: the lessons of the cluster need no Premium) and nodes[{id, term, kind, clusterId, summary, requires, lessonId, courseId, available}] in teaching order (every requires stands before its node); lessonId and courseId are null when the graph names no lesson or no live course holds it, available is true when a lab record of the lesson is live. Free for every signed-in learner. COURSE_CONCEPT_GRAPH_NOT_FOUND.",
    })
    async courseConceptGraph(@CurrentPrincipal() identity: IdentityPrincipal): Promise<CourseConceptGraphType> {
        return this.queryBus.execute(
            new GetCourseConceptGraphQuery({ request: {}, principal: { id: identity.subject, role: "authenticated" } }),
        )
    }
}
