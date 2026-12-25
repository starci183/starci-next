"use client"

import { I18nProvider } from "@heroui/react"
import { navigation } from "@starci-next/i18n/navigation"
import { DEFAULT_LOCALE } from "@starci-next/i18n/routing"
import { GrammarRoot } from "@starci/grammar/common"
import { NextIntlClientProvider } from "next-intl"
import type { ReactNode } from "react"

/** What the provider stack takes: the locale resolved on the server, its catalog, the product time zone and the tree it wraps (`content`). */
type ProvidersProps = {
    readonly locale: string
    readonly messages: Record<string, unknown>
    readonly timeZone: string
    readonly content: ReactNode
}

/** True for an app path (one leading slash) that a locale prefix may precede. */
const isAppPath = (href: string): boolean => href.startsWith("/") && !href.startsWith("//")

/** The href an anchor renders: an app path carries the prefix of a non-default locale, so copy-link and open-in-new-tab keep the language. */
const hrefIn = (locale: string, href: string): string => {
    if (locale === DEFAULT_LOCALE || !isAppPath(href)) return href
    return href === "/" ? `/${locale}` : `/${locale}${href}`
}

/** Grammar's root, told how to go to a destination and what address its anchor shows. */
const renderRoot = (router: ReturnType<typeof navigation.useRouter>, locale: string, content: ReactNode): ReactNode => (
    <GrammarRoot
        data-grammar-family="core"
        navigate={(href) => router.push(href)}
        useHref={(href) => hrefIn(locale, href)}
    >
        {content}
    </GrammarRoot>
)

/**
 * Grammar's root with the app's router, so every internal Grammar destination (`Link`, `Button href`, a list row with
 * `href`, a breadcrumb) is a real anchor that navigates without a reload.
 */
const RoutedRoot = (props: Pick<ProvidersProps, "locale" | "content">): ReactNode =>
    renderRoot(navigation.useRouter(), props.locale, props.content)

/**
 * The contexts above every route: next-intl's copy context, React Aria's locale for the grammar's controls and Grammar's Common
 * boundary (its root holds React Aria's router context, so it renders on the client). Both locales are the same, so the sentences
 * and the controls of a page speak one language.
 */
export const Providers = (props: ProvidersProps) => (
    <NextIntlClientProvider locale={props.locale} messages={props.messages} timeZone={props.timeZone}>
        <I18nProvider locale={props.locale}>
            <RoutedRoot locale={props.locale} content={props.content} />
        </I18nProvider>
    </NextIntlClientProvider>
)
