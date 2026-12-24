"use client"

import { DocumentChoice } from "@starci-next/ui"
import { readStoredTheme } from "@/modules/config"
import { GlobalErrorBase } from "./component"

/** The words of one catalog. */
type GlobalErrorWords = {
    readonly title: string
    readonly description: string
    readonly home: string
    readonly retry: string
}

/** The words of each catalog. */
type GlobalErrorCatalogs = Readonly<Record<"vi" | "en", GlobalErrorWords>>

/** What the global page hands over: both catalogs, the unprefixed front door and the statics origin. */
type GlobalErrorProps = {
    readonly words: GlobalErrorCatalogs
    readonly homeHref: string
    readonly staticsBaseUrl: string
    readonly typeface: string
    readonly onRetry: () => void
}

/** The last-resort failure in the reader's language and theme. */
export const GlobalError = (props: GlobalErrorProps) => (
    <DocumentChoice
        homeHref={props.homeHref}
        readStoredTheme={readStoredTheme}
        render={({ locale, theme, homeHref }) => (
            <GlobalErrorBase
                props={{
                    ...props.words[locale],
                    lang: locale,
                    theme,
                    homeHref,
                    staticsBaseUrl: props.staticsBaseUrl,
                    typeface: props.typeface,
                }}
                on={{ retry: props.onRetry }}
            />
        )}
    />
)
