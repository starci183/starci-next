import { Button } from "@starci/grammar/common"
import { BrandLockup, SiteShell } from "@starci-next/ui"
import { getLocale, getTranslations } from "next-intl/server"
import type { ReactNode, ReactElement } from "react"
import { LocaleSwitch } from "@/components/blocks/LocaleSwitch"
import { appI18n } from "@/modules/i18n"
import { APP_ROUTES } from "@/modules/routes"

/** Framework-layout boundary input: the routed page body and nothing else. */
type PublicLayoutProps = { readonly content: ReactNode }

/**
 * The chrome of the pages a recruiter opens without an account (the public CV and the verification of one line), resolved on the
 * server: the site's top bar with the brand lockup, the app's language switch and the way to the sign-in page.
 */
export const PublicLayout = async (props: PublicLayoutProps): Promise<ReactElement> => {
    const brand = (await getTranslations("app.shell"))("brand")
    const t = await getTranslations("app.publicCv")
    const locale = await getLocale()
    const hrefOf = (href: string): string => appI18n.navigation.getPathname({ href, locale })
    return (
        <SiteShell
            brand={brand}
            brandMark={
                <BrandLockup brand={brand} logoSrc="/brand/logo.png" homeHref={hrefOf(APP_ROUTES.home)} size="header" />
            }
            actions={
                <>
                    <LocaleSwitch />
                    <Button variant="border" href={hrefOf(APP_ROUTES.signIn)}>
                        {t("signIn")}
                    </Button>
                </>
            }
        >
            {props.content}
        </SiteShell>
    )
}
