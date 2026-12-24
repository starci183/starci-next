import { GlobalDocument } from "../GlobalDocument"
import { NotFoundNotice } from "../NotFoundNotice"

type GlobalNotFoundNoticePropsWords = {
    readonly title: string
    readonly description: string
    readonly home: string
}

/** The document language, the words of the missing address and its way home. */
type GlobalNotFoundNoticeProps = {
    readonly lang: string
    /** The theme of the reader, unknown until the browser has answered: this document stands above the theme provider. */
    readonly theme?: "light" | "dark" | undefined
    /** The catalog's words of the missing address: the title, the description and the way home. */
    readonly words: GlobalNotFoundNoticePropsWords
    /** The app's front door. */
    readonly homeHref: string
    /** Where the statics are served from (`statics/` at the repository root, mirrored to object storage). */
    readonly staticsBaseUrl: string
    /** The font-loader class of `<body>`. */
    readonly typeface?: string | undefined
}

/** An address no locale segment caught: the shared not-found notice inside the whole document, drawn here because the root has no layout that would have drawn it. */
export const GlobalNotFoundNotice = (props: GlobalNotFoundNoticeProps) => (
    <GlobalDocument
        lang={props.lang}
        theme={props.theme}
        label={props.words.title}
        typeface={props.typeface}
        content={
            <NotFoundNotice
                title={props.words.title}
                description={props.words.description}
                homeLabel={props.words.home}
                homeHref={props.homeHref}
                staticsBaseUrl={props.staticsBaseUrl}
            />
        }
    />
)
