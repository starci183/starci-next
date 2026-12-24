import { authErrorKey, EMAIL_PATTERN, PASSWORD_MIN_LENGTH } from "@starci/auth/client"

/** The three ways the sign-in screen takes a learner in: password sign-in, sign-up, and a password reset by emailed link. */
export type AuthMode = "signIn" | "signUp" | "forgot"

/** The step of the mode: the details form, or the note that the emailed link was sent. */
export type AuthStep = "details" | "sent"

/** The social providers the sign-in card can leave for; each is a door of the back end at `/auth/<provider>`. */
export type SocialProvider = "google" | "github"

/** One-off notices above the form. */
export type AuthNotice = "signedOut" | "passwordReset" | "linkResent" | "notConfirmed" | "socialFailed" | "unavailable"

/** The fields of the details form that are wrong as submitted, each by its flag. */
export type WrongFields = {
    readonly email: boolean
    readonly password: boolean
    readonly mismatch: boolean
    readonly terms: boolean
}

/** Why the form refuses, by the stable error code of the answer; the screen words each from the catalog. */
export type AuthProblem =
    | { readonly kind: "credentials" }
    | { readonly kind: "password" }
    | { readonly kind: "rateLimited" }
    /** The submit checks every field before it calls: each flag marks a field that is wrong. */
    | ({ readonly kind: "fields" } & WrongFields)

/** Everything the screen draws that changes: mode, step, the address the link went to, the notice and the refusal. */
export interface AuthState {
    readonly mode: AuthMode
    readonly step: AuthStep
    /** The address the emailed link was sent to, once the step is `sent`. */
    readonly sentTo: string | undefined
    readonly notice: AuthNotice | undefined
    readonly problem: AuthProblem | undefined
    /** The social provider the browser is leaving for, or undefined while it stays. */
    readonly socialPending: SocialProvider | undefined
}

/** The shortest password the sign-up and reset doors accept (the edition's shared bound). */
export { PASSWORD_MIN_LENGTH }
/** The longest password the sign-up and reset doors accept, in bytes (bcrypt reads 72). */
export const PASSWORD_MAX_LENGTH = 72

/** The state a mode starts in; `notice` is the one-off notice the route brought. */
export const startState = (mode: AuthMode, notice: AuthNotice | undefined): AuthState => ({
    mode,
    step: "details",
    sentTo: undefined,
    notice,
    problem: undefined,
    socialPending: undefined,
})

/** The change of state a refused answer causes, read from its stable wire code: a known refusal marks the form, anything else is "unavailable". */
export const failurePatch = (code: string): Partial<AuthState> => {
    const key = authErrorKey(code)
    if (key === "errInvalidCredentials") return { problem: { kind: "credentials" }, notice: undefined }
    if (key === "errTooMany") return { problem: { kind: "rateLimited" }, notice: undefined }
    if (key === "errWeakPassword") return { problem: { kind: "password" }, notice: undefined }
    if (key === "errEmailNotConfirmed") return { notice: "notConfirmed", problem: undefined }
    return { notice: "unavailable", problem: undefined }
}

/** Whether a password is inside the doors' bounds. */
export const passwordFits = (password: string): boolean =>
    password.length >= PASSWORD_MIN_LENGTH && new TextEncoder().encode(password).length <= PASSWORD_MAX_LENGTH

/** The text of a form field, or an empty string when the field is missing. */
export const fieldOf = (input: FormData, name: string): string => {
    const value = input.get(name)
    return typeof value === "string" ? value : ""
}

/** The address of the form as the doors take it. */
export const emailOf = (form: FormData): string => fieldOf(form, "email").trim().toLowerCase()

/** What is wrong in the form of a mode, every field at once so one submit shows all that needs fixing; undefined when it may be sent. */
export const wrongFieldsOf = (mode: AuthMode, form: FormData): WrongFields | undefined => {
    const password = fieldOf(form, "password")
    const isSignUp = mode === "signUp"
    const wrong: WrongFields = {
        email: !EMAIL_PATTERN.test(emailOf(form)),
        password: isSignUp ? !passwordFits(password) : mode === "signIn" && password === "",
        mismatch: isSignUp && password !== fieldOf(form, "confirm"),
        terms: isSignUp && !form.has("acceptTerms"),
    }
    return Object.values(wrong).includes(true) ? wrong : undefined
}

/** The seconds the learner waits before the emailed link can be sent again. */
export const RESEND_WAIT_SECONDS = 60

/** The resend wait as it stands: which sent email it counts for and how many seconds are left. */
export interface ResendCountdown {
    readonly key: string | undefined
    readonly left: number
}

/** A number of seconds as the `m:ss` clock beside the resend button. */
export const clockOf = (seconds: number): string =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
