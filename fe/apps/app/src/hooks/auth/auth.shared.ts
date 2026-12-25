import type { useTranslations } from "next-intl"
import type { GoodNews, Refusal } from "@/modules/toast"
import { authErrorKey, EMAIL_PATTERN, PASSWORD_MIN_LENGTH } from "@starci/auth/client"

/** The three ways the sign-in screen takes a learner in: password sign-in, sign-up, and a password reset by emailed link. */
export type AuthMode = "signIn" | "signUp" | "forgot"

/** The step of the mode: the details form, or the note that the emailed link was sent. */
export type AuthStep = "details" | "sent"

/** The social providers the sign-in card can leave for; each is a door of the back end at `/auth/<provider>`. */
export type SocialProvider = "google" | "github"

/** One-off notices above the form. */
export type AuthNotice = "signedOut" | "passwordReset" | "notConfirmed" | "socialFailed" | "unavailable"

/** The submit of a form as Grammar hands it over: the values. Grammar's `Form` moves the focus to the first wrong field itself. */
export type FormSubmit = (input: FormData) => void

/** What is wrong with a new password and its confirmation, each under the name of its field. */
export type WrongNewPassword = {
    readonly password: boolean
    readonly confirm: "missing" | "mismatch" | undefined
}

/** The fields of the details form that are wrong as submitted, each under the name of its field. */
export type WrongFields = WrongNewPassword & {
    readonly email: boolean
    readonly acceptTerms: boolean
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

/** The names of the fields that are wrong. */
const wrongNamesOf = (wrong: Partial<WrongFields>): ReadonlyArray<string> =>
    Object.entries(wrong)
        .filter(([, fault]) => fault !== false && fault !== undefined)
        .map(([name]) => name)

/** The confirmation of a new password: left empty, or not the same as the password. */
const confirmFaultOf = (password: string, confirm: string): WrongNewPassword["confirm"] => {
    if (confirm === "") return "missing"
    return confirm === password ? undefined : "mismatch"
}

/** What is wrong with a new password and its confirmation; undefined when they may be sent. */
export const wrongNewPasswordOf = (form: FormData): WrongNewPassword | undefined => {
    const password = fieldOf(form, "password")
    const wrong = { password: !passwordFits(password), confirm: confirmFaultOf(password, fieldOf(form, "confirm")) }
    return wrongNamesOf(wrong).length > 0 ? wrong : undefined
}

/** What is wrong in the form of a mode, every field at once so one submit shows all that needs fixing; undefined when it may be sent. */
export const wrongFieldsOf = (mode: AuthMode, form: FormData): WrongFields | undefined => {
    const isSignUp = mode === "signUp"
    const newPassword = isSignUp ? wrongNewPasswordOf(form) : undefined
    const wrong: WrongFields = {
        email: !EMAIL_PATTERN.test(emailOf(form)),
        password: newPassword?.password === true || (mode === "signIn" && fieldOf(form, "password") === ""),
        confirm: newPassword?.confirm,
        acceptTerms: isSignUp && !form.has("acceptTerms"),
    }
    return wrongNamesOf(wrong).length > 0 ? wrong : undefined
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

/** The translator of the sign-in catalog namespace. */
export type Translator = ReturnType<typeof useTranslations<"app.auth">>

/** The good news the route brought: the act just ended and no part of the page says how. */
export const goodNewsOf = (notice: AuthState["notice"], t: Translator): GoodNews | undefined => {
    if (notice === "signedOut") return { title: t("notice.signedOut") }
    if (notice !== "passwordReset") return undefined
    return { title: t("notice.passwordReset"), description: t("notice.passwordResetDetail") }
}

/** The words of a refused send that names no field: a wrong credential pair, a throttled call or one that did not go. It is told by a toast. */
export const refusalOf = (change: Partial<AuthState>, t: Translator): Refusal | undefined => {
    if (change.problem?.kind === "credentials")
        return { tone: "negative", title: t("notice.credentials"), description: t("notice.credentialsDetail") }
    if (change.problem?.kind === "rateLimited") return { tone: "cautionary", title: t("notice.rateLimited") }
    if (change.notice === "notConfirmed")
        return { tone: "cautionary", title: t("notice.notConfirmed"), description: t("notice.notConfirmedDetail") }
    if (change.notice === "socialFailed") return { tone: "negative", title: t("notice.socialFailed") }
    if (change.notice !== "unavailable") return undefined
    return { tone: "negative", title: t("notice.unavailable") }
}
