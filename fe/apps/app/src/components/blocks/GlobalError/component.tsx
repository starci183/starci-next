import { GlobalErrorNotice } from "@starci-next/ui"

/** The last-resort failure document, every word and address resolved. */
export interface GlobalErrorBaseView {
    readonly lang: string
    readonly theme: "light" | "dark" | undefined
    readonly title: string
    readonly description: string
    readonly home: string
    readonly retry: string
    readonly homeHref: string
    readonly staticsBaseUrl: string
    readonly typeface: string
}

/** Command handlers of the failure document. */
export interface GlobalErrorBaseOn {
    readonly retry: () => void
}

/** What the connected block hands over. */
export interface GlobalErrorBaseProps {
    readonly props: GlobalErrorBaseView
    readonly on: GlobalErrorBaseOn
}

/** Draws the last-resort failure document. */
export const GlobalErrorBase = (props: GlobalErrorBaseProps) => (
    <GlobalErrorNotice
        lang={props.props.lang}
        theme={props.props.theme}
        words={{
            title: props.props.title,
            description: props.props.description,
            home: props.props.home,
            retry: props.props.retry,
        }}
        homeHref={props.props.homeHref}
        onRetry={props.on.retry}
        staticsBaseUrl={props.props.staticsBaseUrl}
        typeface={props.props.typeface}
    />
)
