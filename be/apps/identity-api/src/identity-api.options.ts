import type { ServerOptions } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { HttpSecurityOptions } from "@modules/platform/http-security"
import type { IdentityApiEnv } from "./identity-api.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything the identity-api app needs from its environment, parsed by `identity-api.env.ts` and handed to `AppModule.register`. */
export interface IdentityApiOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** The HTTP listener. */
    readonly server: ServerOptions
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: HttpSecurityOptions
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The identity database connection. */
    readonly database: DatabaseConnectionOptions
    /** Parsed sign-in settings: the issuer, the signing keys, the token and refresh lifetimes, OAuth and the refresh cookie. */
    readonly passport: IdentityApiEnv["passport"]
    /** Parsed outgoing mail settings. */
    readonly mail: IdentityApiEnv["mail"]
    /** Parsed object storage settings for learner avatars. */
    readonly objectStorage: IdentityApiEnv["objectStorage"]
    /** Parsed profile settings: the avatar limits, the longest display name and the signed upload lifetime. */
    readonly profile: IdentityApiEnv["profile"]
}
