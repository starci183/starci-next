"use client"

import { useTranslations } from "next-intl"
import { useEffect } from "react"
import type { AuthNewLinkFormView } from "@starci-next/ui"
import type { FormSubmit } from "./auth.shared"
import { useNewLink } from "./useNewLink"
import { useGoodNewsToast, useRefusalToast } from "@/modules/toast"

/** What useNewLinkForm answers: the form of a new link in words, and its submit. */
type NewLinkFormHook = { readonly form: AuthNewLinkFormView; readonly submit: FormSubmit }

/** The form that mails a new link in place of a dead one: `resend` confirms a mailbox, `forgot` resets a password. */
export const useNewLinkForm = (door: "resend" | "forgot"): NewLinkFormHook => {
    const t = useTranslations("app.auth")
    const { refuse, closeLast } = useRefusalToast()
    const tell = useGoodNewsToast()
    const { outcome, pending, submit } = useNewLink(door, (refusal) => refuse({ title: t(`notice.${refusal}`) }))
    const sentText = door === "forgot" ? t("newLink.sentReset") : t("newLink.sentConfirm")
    useEffect(() => {
        if (outcome === "sent") tell({ title: t("newLink.sentTitle"), description: sentText })
    }, [outcome, tell, t, sentText])
    return {
        form: {
            emailLabel: t("field.email"),
            emailPlaceholder: t("field.emailPlaceholder"),
            emailError: outcome === "email" ? t("error.email") : undefined,
            submitLabel: t("newLink.submit"),
            isPending: pending,
        },
        submit: (form) => {
            closeLast()
            submit(form)
        },
    }
}
