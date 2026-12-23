"use client"

import { useSyncExternalStore, type ReactNode } from "react"

/** The languages an address can name. */
type DocumentLocale = "vi" | "en"

/** The two themes a document can be drawn in. */
type DocumentTheme = "light" | "dark"

/** What a document that replaces the layout reads for itself, since no provider stands above it. */
type DocumentChoiceView = {
    /** The language of the address. */
    readonly locale: DocumentLocale
    /** The theme of the reader; unknown in the server render. */
    readonly theme: DocumentTheme | undefined
    /** The front door in that language. */
    readonly homeHref: string
}

/** The unprefixed front door, the app's read of its stored theme and the document drawn from the choice. */
type DocumentChoiceProps = {
    readonly homeHref: string
    readonly readStoredTheme: () => string | null
    readonly render: (choice: DocumentChoiceView) => ReactNode
}

/** The language of the address: the unprefixed one is Vietnamese; `/en` and what stands under it is English. */
const readAddressLocale = (): DocumentLocale => (/^\/en(\/|$)/.test(window.location.pathname) ? "en" : "vi")

/** The theme the switch stored, else the system's. */
const readerThemeOf = (stored: string | null): DocumentTheme => {
    if (stored === "light" || stored === "dark") return stored
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

/** The front door in the language of the document. */
const localeHomeHref = (locale: DocumentLocale, homeHref: string): string => {
    if (locale !== "en") return homeHref
    return homeHref === "/" ? "/en" : `/en${homeHref}`
}

const unsubscribe = (): void => undefined
const subscribe = (): (() => void) => unsubscribe
const serverLocale = (): DocumentLocale => "vi"
const serverTheme = (): DocumentTheme | undefined => undefined

/** The language and theme of the reader of a global page: the server draws Vietnamese with no theme, the browser corrects both. */
export const DocumentChoice = (props: DocumentChoiceProps): ReactNode => {
    const locale = useSyncExternalStore(subscribe, readAddressLocale, serverLocale)
    const theme = useSyncExternalStore(subscribe, () => readerThemeOf(props.readStoredTheme()), serverTheme)
    return props.render({ locale, theme, homeHref: localeHomeHref(locale, props.homeHref) })
}
