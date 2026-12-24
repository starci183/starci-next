import type { Clock } from "@modules/platform/clock"
import type { Logger } from "@modules/platform/logging"
import type { GithubKeysHttp } from "./github-oidc.contracts"

/** The longest GitHub's keys are used after they were read; past it they are read again or no run is attested. */
export const KEYS_MAX_AGE_MS = 3_600_000

/** The shortest time between two reads caused by an unknown key id, so forged tokens cannot make the app call GitHub each time. */
export const KEYS_REFRESH_FLOOR_MS = 60_000

/** How long one read of the keys may take. */
export const KEYS_TIMEOUT_MS = 5_000

/** What the verifier is built from. */
export interface GithubOidcVerifierConfig {
    /** The outbound HTTP client. */
    readonly http: GithubKeysHttp
    /** The clock the token times and the age of the keys are read against. */
    readonly clock: Clock
    /** Told the reason, never a token, when the keys could not be read. */
    readonly logger: Logger | undefined
    /** The audience the app asks its runs to request their token for. */
    readonly audience: string
}
