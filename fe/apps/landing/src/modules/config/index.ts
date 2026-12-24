/**
 * The only reader of `process.env` in the landing. A value is read when it is asked for, not when the file loads, and a missing
 * value stops the caller with a named error: there is no localhost fallback.
 */

const required = (name: string, value: string | undefined): string => {
    if (value === undefined || value === "") throw new Error(`${name} is not set`)
    return value
}

/** The public origin of the product app the landing hands the reader over to; throws when `NEXT_PUBLIC_APP_URL` is not set. */
export const appUrl = (): string => required("NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL)

const trimTrailingSlashes = (value: string): string => {
    let end = value.length
    while (end > 0 && value[end - 1] === "/") end -= 1
    return value.slice(0, end)
}

/** The public base of the repo-owned media: the full prefix of the statics in the project store; throws when `NEXT_PUBLIC_STATICS_URL` is not set. */
export const landingStaticsBase = (): string =>
    trimTrailingSlashes(required("NEXT_PUBLIC_STATICS_URL", process.env.NEXT_PUBLIC_STATICS_URL))

/** The theme the switch of this app stored in the browser; null when there is none or the storage is closed. */
export const readStoredTheme = (): string | null => {
    try {
        return window.localStorage.getItem("theme")
    } catch {
        return null
    }
}
