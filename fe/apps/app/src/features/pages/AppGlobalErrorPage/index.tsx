import { GlobalError } from "@/components/blocks/GlobalError"
import { brandFontClass } from "@/modules/brand"
import { staticsBase } from "@/modules/config"
import en from "@/modules/i18n/messages/en.json"
import vi from "@/modules/i18n/messages/vi.json"

/** The public props of the last-resort error page: the boundary hands it the retry. */
type AppGlobalErrorPageProps = { readonly onRetry: () => void }

/** The last-resort boundary above the locale layout of the product app: it has no provider, so it hands over both catalogs. */
export const AppGlobalErrorPage = (props: AppGlobalErrorPageProps) => (
    <GlobalError
        words={{ vi: vi.app.errors.global, en: en.app.errors.global }}
        homeHref="/"
        onRetry={props.onRetry}
        staticsBaseUrl={staticsBase()}
        typeface={brandFontClass}
    />
)
