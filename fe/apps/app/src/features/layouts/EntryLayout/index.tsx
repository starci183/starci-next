import { EntryFrame } from "@starci/grammar/common"
import { BrandLockup } from "@starci-next/ui"
import { getLocale, getTranslations } from "next-intl/server"
import type { ReactNode, ReactElement } from "react"
import { LocaleSwitch } from "@/components/blocks/LocaleSwitch"
import { appI18n } from "@/modules/i18n"
import { APP_ROUTES } from "@/modules/routes"

/** Framework-layout boundary input: the routed page body (the card of the entry task) and nothing else. */
type EntryLayoutProps = { readonly content: ReactNode }

/**
 * The entry frame of the sign-in, confirm and reset pages, resolved on the server (owner 2026-11-29: "chỉ có form đăng nhập ở giữa thôi"):
 * Grammar's centred entry frame, the card alone in the middle of the page, the brand lockup at the bar's leading edge and the language
 * switch at its trailing edge; no intro, no picture and no app header.
 */
export const EntryLayout = async (props: EntryLayoutProps): Promise<ReactElement> => {
    const brand = (await getTranslations("app.shell"))("brand")
    const locale = await getLocale()
    const lockup = (
        <BrandLockup
            brand={brand}
            logoSrc="/brand/logo.png"
            homeHref={appI18n.navigation.getPathname({ href: APP_ROUTES.home, locale })}
            size="entry"
        />
    )
    return (
        <EntryFrame label={brand} layout="centred" identity={lockup} tools={<LocaleSwitch />} footer={null}>
            {props.content}
        </EntryFrame>
    )
}
