"use client"

import { authErrorKey, EMAIL_PATTERN } from "@starci/auth/client"
import { useLocale } from "next-intl"
import { useState } from "react"
import { usePostAuthDoorSwr } from "@/hooks/swr"
import { fieldOf, focusFirstWrong, type FormSubmit } from "./auth.shared"

/** Where the request for a new emailed link stands: nothing asked yet, sent, or why it was refused. */
export type NewLinkOutcome = "idle" | "sent" | "email" | "rateLimited" | "unavailable"

/** What useNewLink answers: the outcome to word, whether the call runs and the submit of the form. */
type NewLinkHook = {
    readonly outcome: NewLinkOutcome
    readonly pending: boolean
    readonly submit: FormSubmit
}

/**
 * Asks the back end to email a new link to the address typed: `resend` for the confirmation of a mailbox, `forgot` for a reset. Either
 * door answers the same whether or not the address belongs to an account.
 */
export const useNewLink = (door: "resend" | "forgot"): NewLinkHook => {
    const language = useLocale()
    const [outcome, setOutcome] = useState<NewLinkOutcome>("idle")
    const { trigger, pending } = usePostAuthDoorSwr()
    const submit: FormSubmit = (form, event) => {
        const email = fieldOf(form, "email").trim()
        if (!EMAIL_PATTERN.test(email)) {
            setOutcome("email")
            return focusFirstWrong(event.currentTarget, { email: true })
        }
        setOutcome("idle")
        void trigger({ door, body: { email, language } }).then((failure) => {
            if (failure === undefined) setOutcome("sent")
            else setOutcome(authErrorKey(failure.code) === "errTooMany" ? "rateLimited" : "unavailable")
        })
    }
    return { outcome, pending, submit }
}
