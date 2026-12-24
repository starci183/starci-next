import { createPublicEnv } from "@starci/next-data"

/** Only these non-secret settings cross the document boundary. */
const runtime = createPublicEnv([
    "NEXT_PUBLIC_SITE_URL",
    "NEXT_PUBLIC_STATICS_URL",
    "NEXT_PUBLIC_LOCAL_API_URL",
    "NEXT_PUBLIC_API_URL",
    "NEXT_PUBLIC_AUTH_GOOGLE",
    "NEXT_PUBLIC_AUTH_GITHUB",
    "NEXT_PUBLIC_LESSON_AUDIT",
    "NEXT_PUBLIC_SUPPORT_CONTACT",
])

/** Server-rendered public settings for this deployment. */
export const publicSettingsScript: ReturnType<typeof createPublicEnv>["scriptProps"] = runtime.scriptProps

/**
 * The only reader of `process.env` in this app. A value is read when it is asked for, not when the file loads, and a
 * missing value stops the caller with a named error: there is no localhost fallback.
 */

const required = (name: string, value: string | undefined): string => {
    if (value === undefined || value === "") throw new Error(`${name} is not set`)
    return value
}

/** The public origin of the app, the base of every absolute metadata URL; throws when `NEXT_PUBLIC_SITE_URL` is not set. */
export const siteUrl = (): string => required("NEXT_PUBLIC_SITE_URL", runtime.publicEnv("NEXT_PUBLIC_SITE_URL"))

const trimTrailingSlashes = (value: string): string => {
    let end = value.length
    while (end > 0 && value[end - 1] === "/") end -= 1
    return value.slice(0, end)
}

/** The public base of the repo-owned media: the full prefix of the statics in the project store (`<storage origin>/<bucket>/<prefix>`); throws when `NEXT_PUBLIC_STATICS_URL` is not set. */
export const staticsBase = (): string =>
    trimTrailingSlashes(required("NEXT_PUBLIC_STATICS_URL", runtime.publicEnv("NEXT_PUBLIC_STATICS_URL")))

/** The URL of one static from its staticsKey, the path under `statics/` (`art/topics/databases.webp`); code holds keys, never URLs. */
export const staticsUrl = (key: string): string => `${staticsBase()}/${key}`

/** True when the app is opened on a host of the local machine: the browser then reaches the local api, whose cookie is same-site there. */
const onLocalHost = (): boolean =>
    typeof window !== "undefined" && ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)

/**
 * The origin of the back end api the browser calls directly (GraphQL at `/graphql`) and whose auth doors modules/auth calls; throws when
 * `NEXT_PUBLIC_API_URL` is not set. A dev stack served through a tunnel sets `NEXT_PUBLIC_LOCAL_API_URL` too: the app opened on localhost keeps its
 * local api (the refresh cookie stays same-site), the app opened on the tunnel origin calls the tunnel api.
 */
export const apiUrl = (): string => {
    const local = runtime.publicEnv("NEXT_PUBLIC_LOCAL_API_URL")
    const origin =
        local !== undefined && local !== "" && onLocalHost()
            ? local
            : required("NEXT_PUBLIC_API_URL", runtime.publicEnv("NEXT_PUBLIC_API_URL"))
    return origin.endsWith("/") ? origin.slice(0, -1) : origin
}

/** Whether the back end has Google sign-in configured (`NEXT_PUBLIC_AUTH_GOOGLE=true`, set with the back end GOOGLE_CLIENT_ID): the sign-in card draws its Google button only then, so no environment shows a dead button. */
export const googleSignInEnabled = (): boolean => runtime.publicEnv("NEXT_PUBLIC_AUTH_GOOGLE") === "true"

/** Whether the back end has GitHub sign-in configured (`NEXT_PUBLIC_AUTH_GITHUB=true`, set with the back end GITHUB_CLIENT_ID): the sign-in card draws its GitHub button only then, so no environment shows a dead button. */
export const githubSignInEnabled = (): boolean => runtime.publicEnv("NEXT_PUBLIC_AUTH_GITHUB") === "true"

/**
 * Whether the lesson pages carry the Audit tab (`NEXT_PUBLIC_LESSON_AUDIT=true`, owner 2026-11-28): set by the dev stack alone; the
 * staging and production images build it "false", so there the tab and its `?page=audit` address do not exist.
 */
export const lessonAuditEnabled = (): boolean => runtime.publicEnv("NEXT_PUBLIC_LESSON_AUDIT") === "true"

/**
 * Where a learner writes to a person (`NEXT_PUBLIC_SUPPORT_CONTACT`: an email address, a phone number or the address of a page), as it is shown;
 * undefined while the deployment names none, and the screens then promise no contact.
 */
export const supportContact = (): string | undefined => {
    const contact = runtime.publicEnv("NEXT_PUBLIC_SUPPORT_CONTACT")?.trim()
    return contact === undefined || contact === "" ? undefined : contact
}

/** The theme the switch of this app stored in the browser; null when there is none or the storage is closed. */
export const readStoredTheme = (): string | null => {
    try {
        return window.localStorage.getItem("theme")
    } catch {
        return null
    }
}
