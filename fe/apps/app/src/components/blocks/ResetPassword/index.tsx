"use client"

import { useTranslations } from "next-intl"
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, useNewLinkForm, useResetPassword } from "@/hooks/auth"
import { confirmErrorOf } from "@/hooks/authNotices"
import { ResetPasswordBase } from "./component"

/** What the reset page tells the card: the token the emailed link carried (when it did), where a finished reset goes and where the sign-in screen is. */
type ResetPasswordProps = {
    readonly token: string | undefined
    /** The sign-in screen with the "password was reset" notice. */
    readonly doneHref: string
    readonly signInHref: string
}

/** The reset panel: a link that no longer works is said first, with the way to a new one; else the new password and its confirmation, sent with the emailed token; a success leaves for the sign-in screen. */
export const ResetPassword = (props: ResetPasswordProps) => {
    const t = useTranslations("app.auth")
    const reset = useResetPassword(props.token, props.doneHref)
    const newLink = useNewLinkForm("forgot")
    const wrong = reset.problem?.kind === "fields" ? reset.problem : undefined
    const bounds = { min: PASSWORD_MIN_LENGTH, max: PASSWORD_MAX_LENGTH }
    return (
        <ResetPasswordBase
            props={{
                title: t("reset.title"),
                subtitle: t("reset.subtitle"),
                notice: reset.problem?.kind === "unavailable" ? t("notice.unavailable") : undefined,
                checking: reset.isChecking ? t("reset.checking") : undefined,
                invalid:
                    reset.problem?.kind === "invalid"
                        ? {
                              title: t("reset.expired.title"),
                              text: t("reset.expired.text"),
                              form: newLink.form,
                              signInLabel: t("confirm.signIn"),
                              signInHref: props.signInHref,
                          }
                        : undefined,
                newPasswordLabel: t("field.newPassword"),
                confirmLabel: t("field.confirm"),
                passwordLength: {
                    label: t("field.passwordLength", bounds),
                    ...bounds,
                },
                passwordPlaceholder: t("field.passwordPlaceholder"),
                confirmPlaceholder: t("field.confirmPlaceholder"),
                reveal: t("field.reveal"),
                hide: t("field.hide"),
                submitLabel: t("reset.submit"),
                passwordError: wrong?.password === true ? t("error.password", bounds) : undefined,
                confirmError: confirmErrorOf(wrong?.confirm, t),
                isPending: reset.pending,
            }}
            on={{
                submit: reset.submit,
                requestLink: newLink.submit,
                passwordReading: (count) => t("field.passwordReading", { count, max: bounds.max }),
            }}
        />
    )
}
