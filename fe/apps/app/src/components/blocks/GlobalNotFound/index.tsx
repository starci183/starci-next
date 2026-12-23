"use client"

import { DocumentChoice } from "@starci-next/ui"
import { readStoredTheme } from "@/modules/config"
import { GlobalNotFoundBase } from "./component"

/** The words of one catalog. */
type GlobalNotFoundWords = {
    readonly title: string
    readonly description: string
    readonly home: string
}

/** The words of each catalog. */
type GlobalNotFoundCatalogs = Readonly<Record<"vi" | "en", GlobalNotFoundWords>>

/** What the global page hands over: both catalogs, the unprefixed front door and the statics origin. */
type GlobalNotFoundProps = {
    readonly words: GlobalNotFoundCatalogs
    readonly homeHref: string
    readonly staticsBaseUrl: string
    readonly typeface: string
}

/** The unknown address in the reader's language and theme. */
export const GlobalNotFound = (props: GlobalNotFoundProps) => (
    <DocumentChoice
        homeHref={props.homeHref}
        readStoredTheme={readStoredTheme}
        render={({ locale, theme, homeHref }) => (
            <GlobalNotFoundBase
                props={{
                    ...props.words[locale],
                    lang: locale,
                    theme,
                    homeHref,
                    staticsBaseUrl: props.staticsBaseUrl,
                    typeface: props.typeface,
                }}
            />
        )}
    />
)
