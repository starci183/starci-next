import type { ServerOptions } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { HttpSecurityOptions } from "@modules/platform/http-security"
import type { PayosOptions } from "@modules/integrations/payos"
import type { SepayOptions } from "@modules/integrations/sepay"
import type { CommerceApiEnv, JwksVerifierConfig } from "./commerce-api.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything the commerce-api app needs from its environment, parsed by `commerce-api.env.ts` and handed to `AppModule.register`. */
export interface CommerceApiOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** The HTTP listener. */
    readonly server: ServerOptions
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: HttpSecurityOptions
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The commerce database connection. */
    readonly database: DatabaseConnectionOptions
    /** Offline JWKS verifier settings pointing at identity-api. */
    readonly jwks: JwksVerifierConfig
    /** The SePay channel, or null when this instance serves no SePay rail. */
    readonly sepay: SepayOptions | null
    /** The payOS channel, or null when this instance serves no payOS rail. */
    readonly payos: PayosOptions | null
    /** Parsed purchase settings: the provider return base. */
    readonly purchase: CommerceApiEnv["purchase"]
    /** Parsed entitlement settings: dev-grant switch and free Essentials parts. */
    readonly entitlement: CommerceApiEnv["entitlement"]
}
