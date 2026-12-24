import { Injectable, Optional, type CanActivate, type ExecutionContext } from "@nestjs/common"
import type { Reflector } from "@nestjs/core"
import type { VerifyAccessToken } from "@modules/integrations/passport"
import { InjectReflector } from "@modules/platform/composition"
import type { Principal } from "@modules/platform/cqrs"
import { requestOf } from "@modules/platform/http-security"
import { unwrapOutcome } from "@modules/platform/primitives"
import { ACCOUNT_ROLES_KEY, InjectAccountRolesReader, type AccountRolesReader } from "./account-roles.port"
import { AccountStandingService } from "./account-standing.service"
import { admit } from "./admission.policy"
import type { CredentialMetadata } from "./credential.contracts"
import { InjectDisabledAccounts, type DisabledAccountsPort } from "./disabled-accounts.port"
import { IdentityError, IdentityErrorCode } from "./errors/identity.error"
import { PublicReason, type IdentityPrincipal, type PublicMetadata } from "./identity.contracts"
import { CREDENTIAL_KEY, InjectAccessTokenVerifier, PUBLIC_KEY } from "./identity.decorators"

const toPrincipalOf = (identity: IdentityPrincipal): Principal => ({
    id: identity.subject,
    role: "authenticated",
    ...(identity.email === null ? {} : { email: identity.email }),
})

const bearerToken = (authorization: string | undefined): string | undefined => {
    const [scheme, token, extra] = authorization?.split(" ") ?? []
    return scheme?.toLowerCase() === "bearer" && token && extra === undefined ? token : undefined
}

@Injectable()
/**
 * The fourth app guard and default-deny gate: a credential door requires the matching principal from `CredentialGuard`,
 * a public door states its reason, and every other door requires a principal verified from the app's own access token whose
 * account still stands. The roles and name of the account are read from it afresh on every request; an app that does not hold the
 * accounts reads its own copy of the disabled ones on every request, admits nobody while it has none, and asks for the roles on the doors
 * marked `@ReadsAccountRoles` alone. It never calls another guard.
 */
export class AuthGuard implements CanActivate {
    constructor(
        @InjectReflector() private readonly reflector: Reflector,
        @InjectAccessTokenVerifier() private readonly verifyAccessToken: VerifyAccessToken,
        @Optional() private readonly accounts?: AccountStandingService,
        @Optional() @InjectAccountRolesReader() private readonly roles?: AccountRolesReader,
        @Optional() @InjectDisabledAccounts() private readonly disabled?: DisabledAccountsPort,
    ) {}

    /** Verifies session tokens only for doors without public or credential metadata, then applies the admission policy. */
    async canActivate(context: ExecutionContext): Promise<boolean> {
        const targets = [context.getHandler(), context.getClass()]
        const required = this.reflector.getAllAndOverride<CredentialMetadata | undefined>(CREDENTIAL_KEY, targets)
        const metadata = this.reflector.getAllAndOverride<PublicMetadata | undefined>(PUBLIC_KEY, targets)
        const credential =
            required === undefined ? undefined : { required, principal: requestOf(context).credentialPrincipal }
        if (metadata?.reason === PublicReason.GuestRead && required === undefined) {
            await this.admitGuestOrLearner(requestOf(context))
        } else {
            const principal =
                metadata === undefined && required === undefined
                    ? await this.sessionPrincipal(requestOf(context), this.asksRoles(targets))
                    : undefined
            unwrapOutcome(admit(metadata, principal, credential), IdentityError)
        }
        return true
    }

    /**
     * Sets the principal when the request carries a valid access token of a standing account; a missing, expired, forged or
     * unknown token is a guest. It never creates a session and never refuses.
     */
    private async admitGuestOrLearner(request: ReturnType<typeof requestOf>): Promise<void> {
        delete request.principal
        delete request.identityPrincipal
        const token = bearerToken(request.headers.authorization)
        if (token === undefined) return
        const verified = await this.verifyAccessToken(token)
        if (verified.kind !== "ok") return
        try {
            const identity = await this.standing(verified.value.id, verified.value.email)
            request.principal = toPrincipalOf(identity)
            request.identityPrincipal = identity
        } catch (error) {
            if (
                error instanceof IdentityError &&
                (error.code === IdentityErrorCode.Unauthenticated || error.code === IdentityErrorCode.AccountDisabled)
            )
                return
            throw error
        }
    }

    /** Records and answers the caller of a verified access token; no token or a refused one is nobody. */
    private async sessionPrincipal(
        request: ReturnType<typeof requestOf>,
        needsRoles: boolean,
    ): Promise<Principal | undefined> {
        const token = bearerToken(request.headers.authorization)
        if (token === undefined) return undefined
        const verified = await this.verifyAccessToken(token)
        if (verified.kind !== "ok") return undefined
        const standing = await this.standing(verified.value.id, verified.value.email)
        const identity = needsRoles ? await this.withRoles(standing, token) : standing
        const principal = toPrincipalOf(identity)
        request.principal = principal
        request.identityPrincipal = identity
        return principal
    }

    /** True on a door that decides by roles in an app that does not hold the accounts. */
    private asksRoles(targets: Parameters<Reflector["getAllAndOverride"]>[1]): boolean {
        return (
            this.accounts === undefined &&
            this.reflector.getAllAndOverride<boolean | undefined>(ACCOUNT_ROLES_KEY, targets) === true
        )
    }

    /** The identity with the roles its account holds now; an app that bound no reader refuses the door instead of reading "no role". */
    private async withRoles(identity: IdentityPrincipal, accessToken: string): Promise<IdentityPrincipal> {
        if (this.roles === undefined) throw new IdentityError({ code: IdentityErrorCode.RolesUnavailable })
        return { ...identity, roles: await this.roles.rolesOf(accessToken) }
    }

    private async standing(userId: string, tokenEmail: string | undefined): Promise<IdentityPrincipal> {
        if (this.accounts !== undefined) return this.accounts.standing(userId, tokenEmail)
        if (this.disabled === undefined) throw new IdentityError({ code: IdentityErrorCode.Unauthenticated })
        if (await this.disabled.getIsDisabled(userId)) throw new IdentityError({ code: IdentityErrorCode.AccountDisabled })
        return { subject: userId, roles: [], displayName: null, email: tokenEmail ?? null }
    }
}
