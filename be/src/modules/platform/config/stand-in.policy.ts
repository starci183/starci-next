import type { EnvSource } from "./env-source.config"
import { ConfigError, ConfigErrorCode } from "./errors/config.error"

/** The word a stand-in value carries: well formed, so the format check of a real key passes, and still told apart from one. */
const PLACEHOLDER_MARK = "placeholder"

/** What a set of keys of one outside service amounts to, with the key that makes it half filled. */
export type FilledState =
    | { readonly state: "off" }
    | { readonly state: "on" }
    | { readonly state: "missing"; readonly key: string }
    | { readonly state: "stand-in"; readonly key: string }

/** True when a declared value is a stand-in the owner has yet to replace. */
export const isStandIn = (value: string | undefined): boolean =>
    value?.toLowerCase().includes(PLACEHOLDER_MARK) === true

/**
 * Judges the keys of one outside service: off while none is declared or all are stand-ins, on once all are real, and otherwise half
 * filled, naming the first key that is missing or still a stand-in.
 */
export const filledStateOf = (
    keys: ReadonlyArray<string>,
    valueOf: (key: string) => string | undefined,
): FilledState => {
    const missing = keys.filter((key) => valueOf(key) === undefined)
    if (missing.length === keys.length) return { state: "off" }
    const [absent] = missing
    if (absent !== undefined) return { state: "missing", key: absent }
    const standIns = keys.filter((key) => isStandIn(valueOf(key)))
    const [first] = standIns
    if (first === undefined) return { state: "on" }
    return standIns.length === keys.length ? { state: "off" } : { state: "stand-in", key: first }
}

/** The keys only an outside service can issue: the ones that may hold a stand-in until the owner fills them (the runtime/env/KEYS.md of the unit). */
const OUTSIDE_KEYS: ReadonlyArray<string> = [
    "GITHUB_CLIENT_ID",
    "GITHUB_CLIENT_SECRET",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "MAIL_FROM",
    "MAIL_HOST",
    "MAIL_PASSWORD",
    "MAIL_USER",
    "PAYOS_API_KEY",
    "PAYOS_CHECKSUM_KEY",
    "PAYOS_CLIENT_ID",
    "SEPAY_IPN_SECRET_KEY",
    "SEPAY_MERCHANT_ID",
    "SEPAY_SIGNING_SECRET_KEY",
]

/** True when the key holds a stand-in (a well-formed value carrying the word `placeholder`) that the owner has yet to replace. */
export const isPlaceholder = (env: EnvSource, key: string): boolean => isStandIn(env.optional(key))

/** The names, never the values, of the outside keys that still hold a stand-in. */
export const placeholderKeys = (env: EnvSource): ReadonlyArray<string> =>
    OUTSIDE_KEYS.filter((key) => isPlaceholder(env, key))

/**
 * True when every key of an optional outside service holds a real value; false when none is declared or all are stand-ins, so
 * the service is off. A half-filled set is a boot failure naming the key to fill: one that is missing, or one still a stand-in.
 */
export const isFilled = (env: EnvSource, keys: ReadonlyArray<string>): boolean => {
    const filled = filledStateOf(keys, (key) => env.optional(key))
    if (filled.state === "missing")
        throw new ConfigError({ code: ConfigErrorCode.KeyMissing, params: { key: filled.key } })
    if (filled.state === "stand-in")
        throw new ConfigError({ code: ConfigErrorCode.KeyPlaceholder, params: { key: filled.key } })
    return filled.state === "on"
}
