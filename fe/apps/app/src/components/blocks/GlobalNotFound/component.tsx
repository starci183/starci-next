import { GlobalNotFoundNotice } from "@starci-next/ui"

/** The unknown-address document, every word and address resolved. */
export interface GlobalNotFoundBaseView {
    readonly lang: string
    readonly theme: "light" | "dark" | undefined
    readonly title: string
    readonly description: string
    readonly home: string
    readonly homeHref: string
    readonly staticsBaseUrl: string
    readonly typeface: string
}

/** What the connected block hands over. */
export interface GlobalNotFoundBaseProps {
    readonly props: GlobalNotFoundBaseView
}

/** Draws the unknown-address document. */
export const GlobalNotFoundBase = (props: GlobalNotFoundBaseProps) => (
    <GlobalNotFoundNotice
        lang={props.props.lang}
        theme={props.props.theme}
        words={{
            title: props.props.title,
            description: props.props.description,
            home: props.props.home,
        }}
        homeHref={props.props.homeHref}
        staticsBaseUrl={props.props.staticsBaseUrl}
        typeface={props.props.typeface}
    />
)
