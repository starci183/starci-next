import { QueryHandler } from "@nestjs/cqrs"
import { IdentitySignInService } from "@modules/domain/identity"
import type { JwksDocument } from "@modules/integrations/passport"
import { ICQRSHandler } from "@modules/platform/cqrs"
import { InjectLogger, type Logger } from "@modules/platform/logging"
import { GetWellKnownJwksQuery } from "./get-well-known-jwks.query"

@QueryHandler(GetWellKnownJwksQuery)
/** Answers the public signing key set as a standard OIDC JWKS document. */
export class GetWellKnownJwksHandler extends ICQRSHandler<GetWellKnownJwksQuery, JwksDocument> {
    constructor(
        @InjectLogger() logger: Logger,
        private readonly signIn: IdentitySignInService,
    ) {
        super(logger)
    }

    protected override process(): Promise<JwksDocument> {
        return this.signIn.jwks()
    }
}
