import { type EnvSource, parseServerConfig, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseHttpSecurityConfig } from "@modules/platform/http-security"
import { parseProfileConfig } from "@modules/domain/profile"
import { parseMailConfig } from "@modules/integrations/mail"
import { parseObjectStorageConfig } from "@modules/integrations/object-storage"
import { parsePassportConfig } from "@modules/integrations/passport"
import { parseLoggingConfig } from "@modules/platform/logging"

/** The identity-api environment values required before composition. */
export interface IdentityApiEnv {
    /** Where the lines of the log go: stdout and stderr, and Loki when the environment declares LOKI_URL. */
    readonly logging: ReturnType<typeof parseLoggingConfig>
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** The HTTP listener (default port 3201). */
    readonly server: ReturnType<typeof parseServerConfig>
    /** The origin allowlist and rate limits. */
    readonly httpSecurity: ReturnType<typeof parseHttpSecurityConfig>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The identity database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** The app's own sign-in: the issuer, the signing keys, the lifetimes, Google/GitHub and the refresh cookie. */
    readonly passport: ReturnType<typeof parsePassportConfig>
    /** Outgoing mail: the SMTP server and the sender. */
    readonly mail: ReturnType<typeof parseMailConfig>
    /** S3-compatible object storage for learner avatars. */
    readonly objectStorage: ReturnType<typeof parseObjectStorageConfig>
    /** The profile capability: the avatar limits, the longest display name and the signed upload lifetime. */
    readonly profile: ReturnType<typeof parseProfileConfig>
}

/** Reads the identity-api environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readIdentityApiEnv = (env: EnvSource): IdentityApiEnv => ({
    logging: parseLoggingConfig(env, "identity-api"),
    keysToFill: placeholderKeys(env),
    server: parseServerConfig(env),
    httpSecurity: parseHttpSecurityConfig(env),
    http: parseHttpConfig(env),
    database: parseDatabaseConfig(env, "identity"),
    passport: parsePassportConfig(env),
    mail: parseMailConfig(env),
    objectStorage: parseObjectStorageConfig(env),
    profile: parseProfileConfig(env),
})
