import { Args, Query, Resolver } from "@nestjs/graphql"
import type { QueryBus } from "@nestjs/cqrs"
import { Public, PublicReason } from "@modules/domain/identity"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { RateLimit, RateTier } from "@modules/platform/http-security"
import { GetResetLinkUsableQuery } from "../../application/get-reset-link-usable.query"
import { ResetLinkInput } from "./dto/reset-link.input"
import { toGetResetLinkUsableParams } from "./reset-link-usable.mapper"

@Resolver()
/** GraphQL door resetLinkUsable; it needs no session, spends nothing and is limited like every sign-in door. */
export class ResetLinkUsableResolver {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Whether the reset link can still be spent; a used, an expired and an unknown one answer the same. */
    @Query(() => Boolean, { name: "resetLinkUsable" })
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    resetLinkUsable(@Args("input") input: ResetLinkInput): Promise<boolean> {
        return this.queryBus.execute(new GetResetLinkUsableQuery(toGetResetLinkUsableParams(input)))
    }
}
