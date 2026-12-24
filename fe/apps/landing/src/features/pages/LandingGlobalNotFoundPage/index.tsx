import { GlobalNotFound } from "@/components/blocks/GlobalNotFound"
import { landingStaticsBase } from "@/modules/config"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"
import { LANDING_ROUTES } from "@/modules/routes"

/** The unknown address above every locale segment of the landing: it has no provider, so it hands over both catalogs. */
export const LandingGlobalNotFoundPage = () => (
    <GlobalNotFound
        words={{ vi: vi.landing.notFound, en: en.landing.notFound }}
        homeHref={LANDING_ROUTES.home}
        staticsBaseUrl={landingStaticsBase()}
    />
)
