import type { ServerOptions } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { HttpSecurityOptions } from "@modules/platform/http-security"
import type { AiGatewayOptions } from "@modules/integrations/ai-gateway"
import type { Judge0Options } from "@modules/integrations/judge0"
import type { JwksVerifierConfig, LearningApiEnv } from "./learning-api.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything learning-api needs from its environment, parsed by `learning-api.env.ts` and handed to `AppModule.register`. */
export interface LearningApiOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** The HTTP listener. */
    readonly server: ServerOptions
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: HttpSecurityOptions
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The core database connection. */
    readonly database: DatabaseConnectionOptions
    /** Offline JWKS verifier settings pointing at identity-api. */
    readonly jwks: JwksVerifierConfig
    /** Parsed object storage settings: the store, its public origin and the bucket of the app's objects. */
    readonly objectStorage: LearningApiEnv["objectStorage"]
    /** The AI pool of the coach, or null when this instance has none and written answers are saved but not graded. */
    readonly aiGateway: AiGatewayOptions | null
    /** Parsed attempt settings: the fair-use limit of coach gradings. */
    readonly attempt: LearningApiEnv["attempt"]
    /** The Judge0 endpoint code runs through, or null when this instance runs no code and a run ends as an internal error. */
    readonly judge0: Judge0Options | null
    /** Parsed practice settings: free problems per pattern, the judge queue and the rate limit. */
    readonly practice: LearningApiEnv["practice"]
    /** Parsed mcp settings: the token limit, the lesson checkouts, the public endpoint and the local embedder. */
    readonly mcp: LearningApiEnv["mcp"]
    /** Parsed incident settings: the lessons whose tier-2 incident is written. */
    readonly incident: LearningApiEnv["incident"]
    /** Optional GitHub OIDC audience override for harness CI bindings. */
    readonly harness: LearningApiEnv["harness"]
    /** The address of career-api. */
    readonly careerApi: LearningApiEnv["careerApi"]
}
