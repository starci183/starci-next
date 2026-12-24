import type { useTranslations } from "next-intl"
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, type AuthState, type WrongNewPassword } from "@/hooks/auth"
import type { AuthNoticeTone, AuthNoticeView, FieldErrors } from "@/modules/types"

/** The translator of the sign-in catalog namespace. */
export type Translator = ReturnType<typeof useTranslations<"app.auth">>

/** The tone each one-off notice is drawn in. */
const NOTICE_TONES = {
    signedOut: "affirmative",
    passwordReset: "affirmative",
    linkResent: "affirmative",
    notConfirmed: "cautionary",
    socialFailed: "negative",
    unavailable: "negative",
} as const satisfies Record<NonNullable<AuthState["notice"]>, AuthNoticeTone>

const descriptionOf = (notice: NonNullable<AuthState["notice"]>, t: Translator): string | undefined => {
    if (notice === "notConfirmed") return t("notice.notConfirmedDetail")
    if (notice === "passwordReset") return t("notice.passwordResetDetail")
    return undefined
}

/** The notice above the form: a refused credential pair or a throttled sign-in first, then the one-off notice of the state. */
export const noticeOf = (state: AuthState, t: Translator): AuthNoticeView | undefined => {
    if (state.problem?.kind === "credentials")
        return { tone: "negative", title: t("notice.credentials"), description: t("notice.credentialsDetail") }
    if (state.problem?.kind === "rateLimited")
        return { tone: "cautionary", title: t("notice.rateLimited"), description: undefined }
    if (state.notice === undefined) return undefined
    return {
        tone: NOTICE_TONES[state.notice],
        title: t(`notice.${state.notice}`),
        description: descriptionOf(state.notice, t),
    }
}

const passwordErrorOf = (state: AuthState, t: Translator): string =>
    state.mode === "signIn"
        ? t("error.passwordMissing")
        : t("error.password", { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH })

/** The message under the confirmation of a new password: what it still needs, or that it differs. */
export const confirmErrorOf = (fault: WrongNewPassword["confirm"], t: Translator): string | undefined => {
    if (fault === undefined) return undefined
    return t(fault === "missing" ? "error.confirmMissing" : "error.mismatch")
}

/** The message under each field, from the problem of the last refusal; the one of the terms goes as soon as they are accepted. */
export const fieldErrorsOf = (state: AuthState, isTermsAccepted: boolean, t: Translator): FieldErrors => {
    const problem = state.problem
    const fields = problem?.kind === "fields" ? problem : undefined
    return {
        emailError: fields?.email === true ? t("error.email") : undefined,
        passwordError:
            problem?.kind === "password" || fields?.password === true ? passwordErrorOf(state, t) : undefined,
        confirmError: confirmErrorOf(fields?.confirm, t),
        termsError: fields?.acceptTerms === true && !isTermsAccepted ? t("error.terms") : undefined,
    }
}
