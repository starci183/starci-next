"use client"

import { useTranslations } from "next-intl"
import type { AuthNewLinkFormView, AuthNewLinkNotice } from "@starci-next/ui"
import type { FormSubmit } from "./auth.shared"
import { useNewLink, type NewLinkOutcome } from "./useNewLink"

/** What useNewLinkForm answers: the form of a new link in words, and its submit. */
type NewLinkFormHook = { readonly form: AuthNewLinkFormView; readonly submit: FormSubmit }

/** The notice of a request for a new link: sent, or why it did not go; none while nothing was asked or the address itself is wrong. */
const noticeOf = (
    t: ReturnType<typeof useTranslations<"app.auth">>,
    outcome: NewLinkOutcome,
    sentText: string,
): AuthNewLinkNotice | undefined => {
    switch (outcome) {
        case "sent":
            return { tone: "affirmative", title: t("newLink.sentTitle"), text: sentText }
        case "rateLimited":
            return { tone: "negative", title: t("notice.rateLimited") }
        case "unavailable":
            return { tone: "negative", title: t("notice.unavailable") }
        case "idle":
        case "email":
            return undefined
    }
}

/** The form that mails a new link in place of a dead one: `resend` confirms a mailbox, `forgot` resets a password. */
export const useNewLinkForm = (door: "resend" | "forgot"): NewLinkFormHook => {
    const t = useTranslations("app.auth")
    const { outcome, pending, submit } = useNewLink(door)
    return {
        form: {
            emailLabel: t("field.email"),
            emailPlaceholder: t("field.emailPlaceholder"),
            emailError: outcome === "email" ? t("error.email") : undefined,
            submitLabel: t("newLink.submit"),
            isPending: pending,
            notice: noticeOf(t, outcome, door === "forgot" ? t("newLink.sentReset") : t("newLink.sentConfirm")),
        },
        submit,
    }
}
