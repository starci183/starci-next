import { createIssuerVerifier, mapped, unmapped } from "@starci/auth/oidc"
import { ok, refused, type Outcome } from "@modules/platform/primitives"

/** Authenticated principal extracted from a verified JWKS access token. */
export interface JwksPrincipal {
    /** Subject user identifier (`sub`). */
    readonly id: string
    /** Authenticated role literal. */
    readonly role: "authenticated"
    /** Optional email claim. */
    readonly email?: string
    /** Optional session identifier (`sid`). */
    readonly sessionId?: string
}

/** Access token verifier function compatible with `IdentityModule` and `PassportModule`. */
export type JwksVerifyAccessToken<Code extends string = string> = (token: string) => Promise<Outcome<JwksPrincipal, Code>>

/** Settings for offline JWT verification against the identity service's JWKS endpoint. */
export interface JwksVerifierOptions {
    /** Expected token issuer (`iss`). */
    readonly issuer: string
    /** Expected token audience (`aud`), when configured. */
    readonly audience?: string
    /** Identity service JWKS document URL. */
    readonly jwksUri?: string
    /** Alternate spelling of the identity service JWKS document URL. */
    readonly jwksUrl?: string
    /** Admits `http:` JWKS addresses for cluster-internal or local development services. */
    readonly allowInsecureHttp?: boolean
}

/** Builds an offline JWT verifier backed by identity-api's cached JWKS document. */
export const createJwksVerifier = <Code extends string>(
    jwks: JwksVerifierOptions,
    invalidCode: Code,
): JwksVerifyAccessToken<Code> => {
    const uri = jwks.jwksUri ?? jwks.jwksUrl ?? `${jwks.issuer.replace(/\/$/u, "")}/.well-known/jwks.json`
    const verifier = createIssuerVerifier<JwksPrincipal>(
        {
            name: "identity-api",
            issuer: jwks.issuer,
            issuerAliases: [],
            keys: { kind: "jwks", uri },
            algorithms: ["RS256", "ES256", "EdDSA"],
            audience: jwks.audience === undefined ? [] : [jwks.audience],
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
        { allowInsecureHttp: jwks.allowInsecureHttp ?? true },
    )
    return async (token: string) => {
        const verified = await verifier.verify(token)
        return verified.kind === "ok" ? ok(verified.value) : refused(invalidCode)
    }
}
