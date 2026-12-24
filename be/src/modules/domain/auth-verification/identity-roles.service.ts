import { Injectable } from "@nestjs/common"
import { IdentityError, IdentityErrorCode, type AccountRolesReader } from "@modules/domain/identity"
import {
    IdentityApiError,
    IdentityApiErrorCode,
    InjectIdentityApiGateway,
    type IdentityApiGateway,
} from "@modules/integrations/identity-api"

/** The identity code a refusal of identity-api travels under. */
const CODES: Record<IdentityApiErrorCode, IdentityErrorCode> = {
    [IdentityApiErrorCode.Unavailable]: IdentityErrorCode.RolesUnavailable,
    [IdentityApiErrorCode.Unauthenticated]: IdentityErrorCode.Unauthenticated,
    [IdentityApiErrorCode.AccountDisabled]: IdentityErrorCode.AccountDisabled,
}

@Injectable()
/** The roles of an account, read on every call from identity-api, the service that holds it, so a role given or taken counts at once. */
export class IdentityRolesService implements AccountRolesReader {
    constructor(@InjectIdentityApiGateway() private readonly identityApi: IdentityApiGateway) {}

    /** The roles the account of this access token holds now, or the refusal of identity-api as an identity error. */
    rolesOf(accessToken: string): Promise<ReadonlyArray<string>> {
        return this.identityApi.viewerRoles(accessToken).catch((cause: unknown) => {
            const code = cause instanceof IdentityApiError ? CODES[cause.code] : IdentityErrorCode.RolesUnavailable
            throw new IdentityError({ code, cause })
        })
    }
}
