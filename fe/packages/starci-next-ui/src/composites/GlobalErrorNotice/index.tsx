import { GlobalDocument } from "../GlobalDocument"
import { ErrorNotice } from "../ErrorNotice"

type GlobalErrorNoticePropsWords = {
    readonly title: string
    readonly description: string
    readonly home: string
    readonly retry: string
}

/** The document language, the words of the failure, its way home and its retry. */
type GlobalErrorNoticeProps = {
    readonly lang: string
    /** The theme of the reader, unknown until the browser has answered: this document stands above the theme provider. */
    readonly theme?: "light" | "dark" | undefined
    /** The catalog's words of the failure: the title, the description, the way home and the retry. */
    readonly words: GlobalErrorNoticePropsWords
    /** The app's front door, in the language of the document. */
    readonly homeHref: string
    /** Re-render the whole app. */
    readonly onRetry: () => void
    /** Where the statics are served from (`statics/` at the repository root, mirrored to object storage). */
    readonly staticsBaseUrl: string
    /** The font-loader class of `<body>`. */
    readonly typeface?: string | undefined
}

/** The last-resort failure: the shared error notice inside the whole document, drawn here because this boundary replaces the layout that would have drawn it. */
export const GlobalErrorNotice = (props: GlobalErrorNoticeProps) => (
    <GlobalDocument
        lang={props.lang}
        theme={props.theme}
        label={props.words.title}
        typeface={props.typeface}
        content={
            <ErrorNotice
                title={props.words.title}
                description={props.words.description}
                homeLabel={props.words.home}
                homeHref={props.homeHref}
                retryLabel={props.words.retry}
                onRetry={props.onRetry}
                staticsBaseUrl={props.staticsBaseUrl}
            />
        }
    />
)
