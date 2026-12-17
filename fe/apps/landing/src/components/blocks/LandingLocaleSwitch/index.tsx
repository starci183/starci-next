"use client"

import { useLandingLocaleSwitch } from "@/hooks/locale"
import { LandingLocaleSwitchBase } from "./component"

/** The language menu of the landing top bar: the language is part of the address. */
export const LandingLocaleSwitch = () => {
    const language = useLandingLocaleSwitch()
    return (
        <LandingLocaleSwitchBase
            props={{
                label: language.label,
                locale: language.locale,
                isPending: language.isPending,
                options: language.options,
            }}
            on={{ choose: language.choose }}
        />
    )
}
