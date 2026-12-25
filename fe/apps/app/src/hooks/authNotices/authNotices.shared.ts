import {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
    type AuthState,
    type Translator,
    type WrongNewPassword,
} from "@/hooks/auth"
import type { AuthNoticeTone, AuthNoticeView, FieldErrors } from "@/modules/types"

/** The tone of each notice that stands above the form. Good news is a toast, and so is a send that did not go. */
const NOTICE_TONES = {
    notConfirmed: "cautionary",
    socialFailed: "negative",
} as const satisfies Partial<Record<NonNullable<AuthState["notice"]>, AuthNoticeTone>>

/** The notice above the form: the standing fact the route or the step brought. A refused send is a toast, never this. */
export const noticeOf = (state: AuthState, t: Translator): AuthNoticeView | undefined => {
    if (state.notice !== "notConfirmed" && state.notice !== "socialFailed") return undefined
    return {
        tone: NOTICE_TONES[state.notice],
        title: t(`notice.${state.notice}`),
        description: state.notice === "notConfirmed" ? t("notice.notConfirmedDetail") : undefined,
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
