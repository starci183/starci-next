import { type EnvSource, parseServerConfig, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseHttpSecurityConfig } from "@modules/platform/http-security"
import { parseEntitlementConfig } from "@modules/domain/entitlement"
import type { PurchaseOptions } from "@modules/domain/purchase"
import { parsePayosConfig } from "@modules/integrations/payos"
import { parseSepayConfig } from "@modules/integrations/sepay"
import { parseLoggingConfig } from "@modules/platform/logging"

/** Settings for offline EdDSA JWT verification against identity-api's JWKS endpoint. */
export interface JwksVerifierConfig {
    /** Expected `iss` claim matching identity-api's AUTH_JWT_ISSUER. */
    readonly issuer: string
    /** Expected `aud` claim when configured. */
    readonly audience?: string
    /** URL of identity-api's `/.well-known/jwks.json` endpoint. */
    readonly jwksUrl: string
}

/** The commerce-api environment values required before composition. */
export interface CommerceApiEnv {
    /** Where the lines of the log go: stdout and stderr, and Loki when the environment declares LOKI_URL. */
    readonly logging: ReturnType<typeof parseLoggingConfig>
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** The HTTP listener (default port 3202). */
    readonly server: ReturnType<typeof parseServerConfig>
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: ReturnType<typeof parseHttpSecurityConfig>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The commerce database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** Offline JWKS verifier settings pointing at identity-api. */
    readonly jwks: JwksVerifierConfig
    /** The SePay channel, or null when the environment declares none. */
    readonly sepay: ReturnType<typeof parseSepayConfig>
    /** The payOS channel, or null when the environment declares none. */
    readonly payos: ReturnType<typeof parsePayosConfig>
    /** The purchase capability: where a provider sends the buyer back to. */
    readonly purchase: PurchaseOptions
    /** The entitlement capability: dev-grant switch and free Essentials parts. */
    readonly entitlement: ReturnType<typeof parseEntitlementConfig>
}

/** Reads the commerce-api environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readCommerceApiEnv = (env: EnvSource): CommerceApiEnv => {
    const httpSecurity = parseHttpSecurityConfig(env)
    const issuer = env.string("AUTH_JWT_ISSUER")
    const audience = env.optional("AUTH_JWT_AUDIENCE")
    const jwksUrl = env.optional("AUTH_JWKS_URL") ?? `${issuer.replace(/\/$/, "")}/.well-known/jwks.json`
    return {
        logging: parseLoggingConfig(env, "commerce-api"),
        keysToFill: placeholderKeys(env),
        server: parseServerConfig(env),
        httpSecurity,
        http: parseHttpConfig(env),
        database: parseDatabaseConfig(env, "commerce"),
        jwks: {
            issuer,
            ...(audience === undefined ? {} : { audience }),
            jwksUrl,
        },
        sepay: parseSepayConfig(env),
        payos: parsePayosConfig(env),
        purchase: { returnBaseUrl: httpSecurity.allowedOrigins[0] ?? "" },
        entitlement: parseEntitlementConfig(env),
    }
}
