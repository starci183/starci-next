import { DEFAULT_LOCALE } from "@starci-next/i18n/routing"
import { GlobalErrorNotice } from "@starci-next/ui"
import { landingStaticsBase } from "@/modules/config"
import messages from "@/modules/i18n/messages/vi.json"

/** The public props of the landing's last-resort error page: the boundary hands it the retry. */
type LandingGlobalErrorPageProps = { readonly onRetry: () => void }

/** The last-resort boundary above the locale layout of the landing: it has no provider, so it reads the default catalog directly. */
export const LandingGlobalErrorPage = (props: LandingGlobalErrorPageProps) => (
    <GlobalErrorNotice
        lang={DEFAULT_LOCALE}
        words={{
            title: messages.landing.errors.global.title,
            description: messages.landing.errors.global.description,
            home: messages.landing.errors.global.home,
            retry: messages.landing.errors.global.retry,
        }}
        onRetry={props.onRetry}
        staticsBaseUrl={landingStaticsBase()}
    />
)
