import type { HttpSecurityOptions } from "@modules/platform/http-security"
import type { ServerOptions } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { AiGatewayOptions } from "@modules/integrations/ai-gateway"
import type { CareerApiEnv, CareerApiJwksConfig } from "./career-api.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything the career-api app needs from its environment, parsed by `career-api.env.ts` and handed to `AppModule.register`. */
export interface CareerApiOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** The HTTP listener. */
    readonly server: ServerOptions
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: HttpSecurityOptions
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The career database connection. */
    readonly database: DatabaseConnectionOptions
    /** Offline JWT verification settings against identity-api JWKS. */
    readonly jwks: CareerApiJwksConfig
    /** The AI pool of the project coach, or null when this instance has none. */
    readonly aiGateway: AiGatewayOptions | null
    /** Parsed career settings. */
    readonly career: CareerApiEnv["career"]
    /** Parsed project settings. */
    readonly project: CareerApiEnv["project"]
    /** Parsed probe transport options. */
    readonly probe: CareerApiEnv["probe"]
    /** Parsed relay settings. */
    readonly relay: CareerApiEnv["relay"]
    /** The realtime hub the device socket reads. */
    readonly realtime: CareerApiEnv["realtime"]
    /** The object storage the relay reads the harness and lesson tarballs from. */
    readonly objectStorage: CareerApiEnv["objectStorage"]
    /** The address of identity-api. */
    readonly identityApi: CareerApiEnv["identityApi"]
    /** The address of learning-api. */
    readonly learningApi: CareerApiEnv["learningApi"]
}
