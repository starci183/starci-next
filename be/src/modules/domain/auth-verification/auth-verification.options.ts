import type { Type } from "@nestjs/common"
import type { AccountRolesReader, CredentialAuthenticator } from "@modules/domain/identity"
import type { VerifyAccessToken } from "@modules/integrations/passport"

/** Stateless token and credential verification options for service apps that do not compose the identity database. */
export interface AuthVerificationOptions {
    /** Cryptographically verifies an incoming access token against offline JWKS. */
    readonly verifyAccessToken: VerifyAccessToken
    /** Optional app-owned authenticator for `@Credential` doors; fails closed when omitted. */
    readonly credentialAuthenticator?: Type<CredentialAuthenticator>
    /**
     * Reads the roles of the caller's account for the doors marked `@ReadsAccountRoles`; an app without it refuses those doors.
     */
    readonly accountRolesReader?: Type<AccountRolesReader>
}
