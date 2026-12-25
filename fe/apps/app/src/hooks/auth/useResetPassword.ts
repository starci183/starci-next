"use client"

import { isLinkInvalid } from "@starci/auth/client"
import { useTranslations } from "next-intl"
import { useState } from "react"
import { usePostAuthDoorSwr, useQueryResetLinkUsableSwr } from "@/hooks/swr"
import { useRefusalToast } from "@/modules/toast"
import { fieldOf, wrongNewPasswordOf, type FormSubmit, type WrongNewPassword } from "./auth.shared"

/** Why the reset does not go: a dead link, or the fields that are wrong. */
export type ResetProblem = { readonly kind: "invalid" } | ({ readonly kind: "fields" } & WrongNewPassword)

/** What useResetPassword answers: whether the link is still being checked, the refusal to draw, whether the call runs and the submit of the form. */
type ResetPasswordHook = {
    readonly isChecking: boolean
    readonly problem: ResetProblem | undefined
    readonly pending: boolean
    readonly submit: FormSubmit
}

/**
 * The new-password form of the emailed reset link: asks first whether the link still works, so a dead one is said before anything is
 * typed (a check that fails leaves the form, whose door judges the link itself), checks the pair, sends it with the token, and leaves for `doneHref` once the back end set it.
 */
export const useResetPassword = (token: string | undefined, doneHref: string): ResetPasswordHook => {
    const t = useTranslations("app.auth")
    const { refuse, closeLast } = useRefusalToast()
    const link = token === "" ? undefined : token
    const usable = useQueryResetLinkUsableSwr(link)
    const [problem, setProblem] = useState<ResetProblem | undefined>(undefined)
    const { trigger, pending } = usePostAuthDoorSwr()
    const submit: FormSubmit = (form) => {
        const wrong = wrongNewPasswordOf(form)
        setProblem(wrong === undefined ? undefined : { kind: "fields", ...wrong })
        if (wrong !== undefined) return
        closeLast()
        void trigger({ door: "reset", body: { token, password: fieldOf(form, "password") } }).then((failure) => {
            if (failure === undefined) window.location.assign(doneHref)
            else if (isLinkInvalid(failure.code)) setProblem({ kind: "invalid" })
            else refuse({ title: t("notice.unavailable") })
        })
    }
    const isDead = link === undefined || usable.data === false
    return {
        isChecking: link !== undefined && usable.data === undefined && usable.error === undefined,
        problem: isDead ? { kind: "invalid" } : problem,
        pending,
        submit,
    }
}
