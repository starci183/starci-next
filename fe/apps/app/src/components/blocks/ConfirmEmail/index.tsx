"use client"

import { useTranslations } from "next-intl"
import { useConfirmEmail, useNewLinkForm } from "@/hooks/auth"
import { ConfirmEmailBase } from "./component"

/** What the confirm page tells the card: the token the emailed link carried (when it did) and where the sign-in screen is. */
type ConfirmEmailProps = {
    readonly token: string | undefined
    readonly signInHref: string
}

/** The confirm panel: spends the emailed link once when the page opens, says in words whether the account is active, and mails a new link when this one is no good. */
export const ConfirmEmail = (props: ConfirmEmailProps) => {
    const t = useTranslations("app.auth")
    const verdict = useConfirmEmail(props.token)
    const newLink = useNewLinkForm("resend")
    return (
        <ConfirmEmailBase
            props={{
                title: t(`confirm.${verdict}.title`),
                text: t(`confirm.${verdict}.text`),
                isWorking: verdict === "working",
                signInLabel: t("confirm.signIn"),
                signInHref: props.signInHref,
                resend: verdict === "invalid" ? newLink.form : undefined,
            }}
            on={{ resend: newLink.submit }}
        />
    )
}
