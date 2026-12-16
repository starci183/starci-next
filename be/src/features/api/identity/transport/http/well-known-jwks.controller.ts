import { Controller, Get } from "@nestjs/common"
import type { QueryBus } from "@nestjs/cqrs"
import { Public, PublicReason } from "@modules/domain/identity"
import type { JwksDocument } from "@modules/integrations/passport"
import { InjectQueryBus } from "@modules/platform/cqrs"
import { RateLimit, RateTier } from "@modules/platform/http-security"
import { GetWellKnownJwksQuery } from "../../application/get-well-known-jwks.query"

@Controller(".well-known")
/** Serves the standard OIDC JWKS discovery endpoint for offline JWT verification by sibling microservices. */
export class WellKnownJwksController {
    constructor(@InjectQueryBus() private readonly queryBus: QueryBus) {}

    /** Returns the public signing key set as a standard JWKS document. */
    @Get("jwks.json")
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    jwks(): Promise<JwksDocument> {
        return this.queryBus.execute(new GetWellKnownJwksQuery({ request: {} }))
    }
}
