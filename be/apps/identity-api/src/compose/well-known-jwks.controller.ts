import { Controller, Get } from "@nestjs/common"
import { IdentitySignInService, Public, PublicReason } from "@modules/domain/identity"
import type { JwksDocument } from "@modules/integrations/passport"
import { RateLimit, RateTier } from "@modules/platform/http-security"

@Controller(".well-known")
/** Serves the standard OIDC JWKS discovery endpoint for offline JWT verification by sibling microservices. */
export class WellKnownJwksController {
    constructor(private readonly signIn: IdentitySignInService) {}

    /** Returns the public signing key set as a standard JWKS document. */
    @Get("jwks.json")
    @Public({ reason: PublicReason.AuthHandshake })
    @RateLimit(RateTier.Strict)
    jwks(): Promise<JwksDocument> {
        return this.signIn.jwks()
    }
}
