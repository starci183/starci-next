import { type EnvSource, parseServerConfig, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseHttpSecurityConfig } from "@modules/platform/http-security"
import { parseAttemptConfig } from "@modules/domain/attempt"
import { parseIncidentConfig } from "@modules/domain/incident"
import { parseMcpConfig } from "@modules/domain/mcp"
import { parsePracticeConfig } from "@modules/domain/practice"
import { aiGatewayPlaceholderKeys, parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseCareerApiConfig } from "@modules/integrations/career-api"
import { parseJudge0Config } from "@modules/integrations/judge0"
import { parseObjectStorageConfig } from "@modules/integrations/object-storage"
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

/** Optional harness CI OIDC configuration. */
export interface LearningApiHarnessConfig {
    /** Optional GitHub OIDC audience override for harness CI bindings. */
    readonly ciOidcAudience?: string
}

/** The learning-api environment values required before composition. */
export interface LearningApiEnv {
    /** Where the lines of the log go: stdout and stderr, and Loki when the environment declares LOKI_URL. */
    readonly logging: ReturnType<typeof parseLoggingConfig>
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** The HTTP listener (default port 3203). */
    readonly server: ReturnType<typeof parseServerConfig>
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: ReturnType<typeof parseHttpSecurityConfig>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The core database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** Offline JWKS verifier settings pointing at identity-api. */
    readonly jwks: JwksVerifierConfig
    /** S3-compatible object storage: the endpoint, the public origin links are built on, the bucket and the keys. */
    readonly objectStorage: ReturnType<typeof parseObjectStorageConfig>
    /** The AI pool of the coach, or null when the environment declares no OpenRouter key. */
    readonly aiGateway: ReturnType<typeof parseAiGatewayConfig>
    /** The attempt capability: the fair-use limit of coach gradings. */
    readonly attempt: ReturnType<typeof parseAttemptConfig>
    /** The Judge0 endpoint code runs through, or null when the environment declares none. */
    readonly judge0: ReturnType<typeof parseJudge0Config>
    /** The practice capability: free problems per pattern, the judge queue and the rate limit. */
    readonly practice: ReturnType<typeof parsePracticeConfig>
    /** The mcp capability: the token limit, the lesson checkouts, the public endpoint and the local embedder. */
    readonly mcp: ReturnType<typeof parseMcpConfig>
    /** The incident list: the lessons whose tier-2 incident is written (undeclared outside the development stack). */
    readonly incident: ReturnType<typeof parseIncidentConfig>
    /** Optional GitHub OIDC audience override for harness CI bindings. */
    readonly harness: LearningApiHarnessConfig
    /** The address of career-api, which answers whose device token a relay door was given. */
    readonly careerApi: ReturnType<typeof parseCareerApiConfig>
}

/** Reads the learning-api environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readLearningApiEnv = (env: EnvSource): LearningApiEnv => {
    const issuer = env.string("AUTH_JWT_ISSUER")
    const audience = env.optional("AUTH_JWT_AUDIENCE")
    const jwksUrl = env.optional("AUTH_JWKS_URL") ?? `${issuer.replace(/\/$/u, "")}/.well-known/jwks.json`
    const ciOidcAudience = env.optional("PROJECT_CI_OIDC_AUDIENCE")
    return {
        logging: parseLoggingConfig(env, "learning-api"),
        keysToFill: [...placeholderKeys(env), ...aiGatewayPlaceholderKeys(env)],
        server: parseServerConfig(env),
        httpSecurity: parseHttpSecurityConfig(env),
        http: parseHttpConfig(env),
        database: parseDatabaseConfig(env, "core"),
        jwks: {
            issuer,
            ...(audience === undefined ? {} : { audience }),
            jwksUrl,
        },
        objectStorage: parseObjectStorageConfig(env),
        aiGateway: parseAiGatewayConfig(env),
        attempt: parseAttemptConfig(env),
        judge0: parseJudge0Config(env),
        practice: parsePracticeConfig(env),
        mcp: parseMcpConfig(env),
        incident: parseIncidentConfig(env),
        careerApi: parseCareerApiConfig(env),
        harness: ciOidcAudience === undefined ? {} : { ciOidcAudience },
    }
}
