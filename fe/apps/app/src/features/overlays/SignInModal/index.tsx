"use client"

import { useTranslations } from "next-intl"
import { useState } from "react"
import { useLocalizedPathname } from "@/hooks/locale"
import { useSignInModalStore } from "@/hooks/zustand/signInModal"
import { SignInModalBase } from "./component"

/** The sign-in modal of the app chrome: opened by the header's sign-in entry, it keeps the reader on the page they are on. */
export const SignInModal = () => {
    const t = useTranslations("app.auth")
    const isOpen = useSignInModalStore((state) => state.isOpen)
    const setOpen = useSignInModalStore((state) => state.setOpen)
    const pathname = useLocalizedPathname()
    const returnTo = useSignInModalStore((state) => state.returnTo) ?? pathname
    const [stepTitle, setStepTitle] = useState<string | undefined>(undefined)
    return (
        <SignInModalBase
            props={{ isOpen, title: stepTitle ?? t("modal.title"), closeLabel: t("modal.close"), returnTo }}
            on={{ openChange: setOpen, headingChange: setStepTitle }}
        />
    )
}
