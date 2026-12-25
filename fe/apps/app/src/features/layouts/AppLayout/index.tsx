import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"
import type { ReactNode, ReactElement } from "react"
import { Toaster, WorkspaceShell } from "@starci/grammar/common"
import { AppBottomNav } from "@/components/blocks/AppBottomNav"
import { AppHeader } from "@/components/blocks/AppHeader"
import { AppSidebar } from "@/components/blocks/AppSidebar"
import { SignInModal } from "@/features/overlays/SignInModal"
import { siteUrl } from "@/modules/config"
import { appI18n } from "@/modules/i18n"
import { APP_ROUTES } from "@/modules/routes"

/** Framework-layout boundary input: the routed page body and nothing else. */
type AppLayoutProps = { readonly content: ReactNode }

/** The document title and the absolute base of every metadata URL, for the language in the address. */
export const appLayoutMetadata = async (locale: string): Promise<Metadata> => {
    const t = await getTranslations({ locale, namespace: "app" })
    return { title: t("title"), metadataBase: new URL(siteUrl()) }
}

/** The product app's chrome, resolved on the server: the shell with the top bar, the white sidebar on a wide screen and the bottom bar on a phone. */
export const AppLayout = async (props: AppLayoutProps): Promise<ReactElement> => {
    const t = await getTranslations("app.shell")
    const locale = await getLocale()
    const hrefOf = (href: string): string => appI18n.navigation.getPathname({ href, locale })
    const premiumHref = hrefOf(APP_ROUTES.premium)
    return (
        <WorkspaceShell
            viewport="fixed"
            align="stretch"
            primaryLabel={t("brand")}
            header={
                <AppHeader
                    brand={t("brand")}
                    logoSrc="/brand/logo.png"
                    premiumHref={premiumHref}
                    profileHref={hrefOf(APP_ROUTES.profile)}
                    signInHref={hrefOf(APP_ROUTES.signIn)}
                />
            }
            headerLandmark="slot"
            navigation={<AppSidebar />}
            navigationLabel={t("sidebarLabel")}
            navigationTrack="intrinsic"
            navigationVisibility="wide"
            compactNavigation={<AppBottomNav />}
            compactNavigationLabel={t("sidebarLabel")}
            primary={
                <>
                    {props.content}
                    <SignInModal />
                    <Toaster label={t("toasts")} dismissLabel={t("toastDismiss")} />
                </>
            }
        />
    )
}
