import { Injectable } from "@nestjs/common"
import type { AccountStanding } from "./account-standing.port"
import type { IdentityPrincipal, OptionalTokenEmail } from "./identity.contracts"

@Injectable()
/**
 * The standing of an app that holds no account: it knows the claims of the verified token and nothing else, so it reads no role and
 * learns of a disabled account when the token expires. Only an app without the identity database binds it.
 */
export class TokenStandingService implements AccountStanding {
    /** The caller as the token names it. */
    standing(userId: string, tokenEmail: OptionalTokenEmail): Promise<IdentityPrincipal> {
        return Promise.resolve({ subject: userId, roles: [], displayName: null, email: tokenEmail ?? null })
    }
}
