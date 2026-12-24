import { GlobalNotFound } from "@/components/blocks/GlobalNotFound"
import { brandFontClass } from "@/modules/brand"
import { staticsBase } from "@/modules/config"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"
import { APP_ROUTES } from "@/modules/routes"

/** The unknown address above every locale segment of the app: it has no provider, so it hands over both catalogs. */
export const AppGlobalNotFoundPage = () => (
    <GlobalNotFound
        words={{ vi: vi.app.notFound, en: en.app.notFound }}
        homeHref={APP_ROUTES.home}
        staticsBaseUrl={staticsBase()}
        typeface={brandFontClass}
    />
)
