import { Args, Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { CurrentPrincipal, type IdentityPrincipal } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { GetReviewerNamesQuery } from "../../application/get-reviewer-names.query"
import { ReviewerNameType } from "./dto/reviewer-name.type"
import { ReviewerNamesInput } from "./dto/reviewer-names.input"
import { toGetReviewerNamesParams, toGetReviewerNamesType } from "./get-reviewer-names.mapper"

@Resolver()
/** GraphQL door of the reviewer names; it needs a session with role TEACHER. */
export class GetReviewerNamesResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Reads the names behind reviewer accounts. */
    @Query(() => [ReviewerNameType], { name: "reviewerNames" })
    async reviewerNames(
        @CurrentPrincipal() identity: IdentityPrincipal,
        @Args("input") input: ReviewerNamesInput,
    ): Promise<Array<ReviewerNameType>> {
        const result = await this.queryBus.execute(new GetReviewerNamesQuery(toGetReviewerNamesParams(identity, input)))
        return toGetReviewerNamesType(result)
    }
}
