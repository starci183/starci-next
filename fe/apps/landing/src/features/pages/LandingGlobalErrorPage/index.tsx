import { GlobalError } from "@/components/blocks/GlobalError"
import { landingStaticsBase } from "@/modules/config"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"

/** The public props of the landing's last-resort error page: the boundary hands it the retry. */
type LandingGlobalErrorPageProps = { readonly onRetry: () => void }

/** The last-resort boundary above the locale layout of the landing: it has no provider, so it hands over both catalogs. */
export const LandingGlobalErrorPage = (props: LandingGlobalErrorPageProps) => (
    <GlobalError
        words={{ vi: vi.landing.errors.global, en: en.landing.errors.global }}
        homeHref="/"
        onRetry={props.onRetry}
        staticsBaseUrl={landingStaticsBase()}
    />
)
