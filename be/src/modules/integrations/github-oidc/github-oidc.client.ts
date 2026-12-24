import type { JsonWebKey } from "node:crypto"
import type { Clock } from "@modules/platform/clock"
import type { Logger } from "@modules/platform/logging"
import { isRecord } from "@modules/platform/primitives"
import type { GithubKeysHttp, GithubOidcVerifier, GithubRun, GithubRunVerdict } from "./github-oidc.contracts"
import { GithubOidcLogEvent } from "./github-oidc.log-events"
import { attestationOf, GITHUB_OIDC_JWKS_URL, namesUnknownKey } from "./github-oidc.policy"

/** The longest GitHub's keys are used after they were read; past it they are read again or no run is attested. */
const KEYS_MAX_AGE_MS = 3_600_000

/** The shortest time between two reads caused by an unknown key id, so forged tokens cannot make the app call GitHub each time. */
const KEYS_REFRESH_FLOOR_MS = 60_000

const KEYS_TIMEOUT_MS = 5_000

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

/** GitHub's signing keys and when they were read. */
interface HeldKeys {
    readonly keys: ReadonlyArray<JsonWebKey>
    readonly fetchedAt: number
}

/** The keys of a JWKS answer, or null when it is not one or holds none. */
const keysOf = (status: number, body: unknown): ReadonlyArray<JsonWebKey> | null => {
    if (status !== 200 || !isRecord(body) || !Array.isArray(body["keys"])) return null
    const keys = body["keys"].filter((key): key is JsonWebKey => isRecord(key))
    return keys.length === 0 ? null : keys
}

/**
 * The one check of a GitHub Actions run for every door that takes CI results. The keys come from GitHub's fixed address, are kept an
 * hour at most and are read again for an unknown key id, at most once a minute. When they cannot be read the verdict is
 * `unavailable`: old keys are never used past their hour, and no caller may take that for an attested run.
 */
export const createGithubOidcVerifier = (config: GithubOidcVerifierConfig): GithubOidcVerifier => {
    const { http, clock, logger, audience } = config
    let held: HeldKeys | null = null
    let reading: Promise<HeldKeys | null> | null = null

    const readKeys = async (): Promise<HeldKeys | null> => {
        const now = clock.now().getTime()
        try {
            const answer = await http.request({
                correlationId: `oidc-${now}`,
                method: "GET",
                url: GITHUB_OIDC_JWKS_URL,
                timeoutMs: KEYS_TIMEOUT_MS,
            })
            const keys = keysOf(answer.status, answer.body)
            if (keys === null) {
                logger?.warn(GithubOidcLogEvent.KeysUnavailable, { reason: `status-${answer.status}` })
                return null
            }
            held = { keys, fetchedAt: now }
            return held
        } catch (cause) {
            logger?.warn(GithubOidcLogEvent.KeysUnavailable, { reason: cause instanceof Error ? cause.name : "unavailable" })
            return null
        }
    }

    /** One read at a time: runs that arrive together share its answer. */
    const refresh = (): Promise<HeldKeys | null> => {
        reading ??= readKeys().finally(() => {
            reading = null
        })
        return reading
    }

    const ageOf = (keys: HeldKeys): number => clock.now().getTime() - keys.fetchedAt

    return {
        async verify(run: GithubRun): Promise<GithubRunVerdict> {
            const claim = { ...run, audience }
            const current = held !== null && ageOf(held) < KEYS_MAX_AGE_MS ? held : await refresh()
            if (current === null) return { kind: "refused", reason: "unavailable" }
            const nowS = Math.floor(clock.now().getTime() / 1000)
            if (!namesUnknownKey(claim.token, current.keys) || ageOf(current) < KEYS_REFRESH_FLOOR_MS) {
                return attestationOf(claim, current.keys, nowS)
            }
            const renewed = await refresh()
            return renewed === null
                ? { kind: "refused", reason: "unavailable" }
                : attestationOf(claim, renewed.keys, nowS)
        },
    }
}
