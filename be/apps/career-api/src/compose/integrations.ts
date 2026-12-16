import type { DynamicModule } from "@nestjs/common"
import { createIssuerVerifier, mapped, unmapped } from "@starci/auth/oidc"
import { IDENTITY_ERROR_KINDS, IDENTITY_MESSAGES, IdentityModule } from "@modules/domain/identity"
import { LivenessModule } from "@modules/domain/liveness"
import { RelayCredentialAdapter } from "@modules/domain/relay"
import { AI_GATEWAY_ERROR_KINDS, AI_GATEWAY_MESSAGES, AiGatewayModule } from "@modules/integrations/ai-gateway"
import {
    PASSPORT_ERROR_KINDS,
    PassportErrorCode,
    type OwnPrincipal,
    type VerifyAccessToken,
} from "@modules/integrations/passport"
import type { ErrorKind } from "@modules/platform/errors"
import type { MessageBundle } from "@modules/platform/i18n"
import { ok, refused } from "@modules/platform/primitives"
import type { CareerApiJwksConfig } from "../career-api.env"
import type { CareerApiOptions } from "../career-api.options"

/** Builds an offline JWT verifier backed by identity-api's cached JWKS document. */
const createJwksVerifier = (jwks: CareerApiJwksConfig): VerifyAccessToken => {
    const verifier = createIssuerVerifier<OwnPrincipal>(
        {
            name: "identity-api",
            issuer: jwks.issuer,
            issuerAliases: [],
            keys: { kind: "jwks", uri: jwks.jwksUri },
            algorithms: ["RS256", "ES256", "EdDSA"],
            audience: [jwks.audience],
            requiredClaims: ["sub"],
            identityOf: (claims) => {
                if (typeof claims.sub !== "string" || claims.sub.length === 0) return unmapped("claims", "sub")
                return mapped({
                    id: claims.sub,
                    ...(typeof claims["email"] === "string" ? { email: claims["email"] } : {}),
                    ...(typeof claims["sid"] === "string" ? { sessionId: claims["sid"] } : {}),
                    role: "authenticated",
                })
            },
        },
        { allowInsecureHttp: jwks.allowInsecureHttp },
    )
    return async (token: string) => {
        const verified = await verifier.verify(token)
        return verified.kind === "ok" ? ok(verified.value) : refused(PassportErrorCode.AccessTokenInvalid)
    }
}

/**
 * Integrations and auth verification for career-api: offline JWT verification via JWKS, relay device credential
 * authentication, liveness probe, and the AI gateway for project code reads.
 */
export const integrationsModules = (options: CareerApiOptions): Array<DynamicModule> => [
    IdentityModule.register({
        isGlobal: true,
        verifyAccessToken: createJwksVerifier(options.jwks),
        credentialAuthenticator: RelayCredentialAdapter,
    }),
    LivenessModule.register({ isGlobal: true }),
    AiGatewayModule.register({ isGlobal: true, gateway: options.aiGateway }),
]

/** The error kind tables of the career-api integrations and auth layer. */
export const integrationsErrorKinds: ReadonlyArray<Readonly<Record<string, ErrorKind>>> = [
    IDENTITY_ERROR_KINDS,
    PASSPORT_ERROR_KINDS,
    AI_GATEWAY_ERROR_KINDS,
]

/** The message bundles of the career-api integrations and auth layer. */
export const integrationsMessages: ReadonlyArray<MessageBundle> = [IDENTITY_MESSAGES, AI_GATEWAY_MESSAGES]
