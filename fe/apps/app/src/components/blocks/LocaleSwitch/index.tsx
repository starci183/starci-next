"use client"

import { useLocaleSwitch } from "@/hooks/locale"
import { LocaleSwitchBase } from "./component"

/** The language menu of the app chrome (the header and the sign-in screen): the language is part of the address. */
export const LocaleSwitch = () => {
    const { label, locale, isPending, options, choose } = useLocaleSwitch()
    return <LocaleSwitchBase props={{ label, locale, isPending, options }} on={{ choose }} />
}
