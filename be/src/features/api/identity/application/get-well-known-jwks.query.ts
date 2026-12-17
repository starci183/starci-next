import { Query } from "@nestjs/cqrs"
import type { JwksDocument } from "@modules/integrations/passport"
import type { PublicExecuteParams } from "@modules/platform/cqrs"
import type { GetWellKnownJwksRequest } from "./get-well-known-jwks.contracts"

/** Asks for the public signing key set exposed at `/.well-known/jwks.json`. */
export class GetWellKnownJwksQuery extends Query<JwksDocument> {
    constructor(readonly params: PublicExecuteParams<GetWellKnownJwksRequest>) {
        super()
    }
}
