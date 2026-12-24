import { type EnvSource, parseServerConfig, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseHttpSecurityConfig } from "@modules/platform/http-security"
import { parseRealtimeConfig } from "@modules/platform/realtime"
import { parseCareerConfig } from "@modules/domain/career"
import { parseProjectConfig } from "@modules/domain/project"
import { parseRelayConfig } from "@modules/domain/relay"
import { aiGatewayPlaceholderKeys, parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseObjectStorageConfig } from "@modules/integrations/object-storage"
import { parseProbeConfig } from "@modules/integrations/probe"

/** Offline JWT verification settings against the identity service's JWKS endpoint. */
export interface CareerApiJwksConfig {
    /** Expected token issuer (`iss`). */
    readonly issuer: string
    /** Expected token audience (`aud`). */
    readonly audience: string
    /** Identity service JWKS document URL. */
    readonly jwksUri: string
    /** The GraphQL address of the same identity service, where the signer doors read the caller's roles. */
    readonly identityGraphqlUrl: string
    /** Admits `http:` JWKS addresses for cluster-internal or local development services. */
    readonly allowInsecureHttp: boolean
}

/** The career-api environment values required before composition. */
export interface CareerApiEnv {
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** The HTTP listener (default port 3204). */
    readonly server: ReturnType<typeof parseServerConfig>
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: ReturnType<typeof parseHttpSecurityConfig>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The career database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** Offline JWT verification settings against identity-api JWKS. */
    readonly jwks: CareerApiJwksConfig
    /** The AI pool of the project coach, or null when the environment declares no OpenRouter key. */
    readonly aiGateway: ReturnType<typeof parseAiGatewayConfig>
    /** The career capability: experience review SLA, capacity, and hiring bridge thresholds. */
    readonly career: ReturnType<typeof parseCareerConfig>
    /** The project capability: free projects and milestones, probe caps, CI replay window, and AI code read cap. */
    readonly project: ReturnType<typeof parseProjectConfig>
    /** The probe transport options (public addresses only). */
    readonly probe: ReturnType<typeof parseProbeConfig>
    /** The relay capability: pairing code lifetime, confirm page, device limits per plan, and manifest key. */
    readonly relay: ReturnType<typeof parseRelayConfig>
    /** The realtime hub the device socket reads. */
    readonly realtime: ReturnType<typeof parseRealtimeConfig>
    /** The object storage the relay reads the harness and lesson tarballs from, by their SHA-256. */
    readonly objectStorage: ReturnType<typeof parseObjectStorageConfig>
    /** The GraphQL address of learning-api, which answers whether a learner finished the cases of a lab. */
    readonly learningGraphqlUrl: string
}

/** Reads the career-api environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readCareerApiEnv = (env: EnvSource): CareerApiEnv => {
    const httpSecurity = parseHttpSecurityConfig(env)
    const issuer = env.string("AUTH_JWT_ISSUER")
    const jwksUri = env.optional("AUTH_JWKS_URI") ?? `${issuer.replace(/\/$/, "")}/.well-known/jwks.json`
    return {
        keysToFill: [...placeholderKeys(env), ...aiGatewayPlaceholderKeys(env)],
        server: parseServerConfig(env),
        httpSecurity,
        http: parseHttpConfig(env),
        database: parseDatabaseConfig(env, "career"),
        jwks: {
            issuer,
            audience: env.optional("AUTH_JWT_AUDIENCE") ?? issuer,
            jwksUri,
            // The service that serves the keys is identity-api itself; this path reaches it directly and through the ingress.
            identityGraphqlUrl: new URL("/graphql/identity", jwksUri).href,
            allowInsecureHttp: jwksUri.startsWith("http://"),
        },
        aiGateway: parseAiGatewayConfig(env),
        career: parseCareerConfig(env),
        project: parseProjectConfig(env),
        probe: parseProbeConfig(env),
        relay: parseRelayConfig(env, httpSecurity.allowedOrigins[0] ?? ""),
        realtime: parseRealtimeConfig(env),
        objectStorage: parseObjectStorageConfig(env),
        // The issuer is the public origin whose ingress routes every service; a deployment may name the origin inside the cluster.
        learningGraphqlUrl: new URL("/graphql/learning", env.optional("LEARNING_API_URL") ?? issuer).href,
    }
}
