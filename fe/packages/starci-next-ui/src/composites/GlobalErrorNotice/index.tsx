import { GrammarRoot, WorkspaceShell } from "@starci/grammar/common"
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
    /** The catalog's words of the failure: the title, the description, the way home and the retry. */
    readonly words: GlobalErrorNoticePropsWords
    /** Re-render the whole app. */
    readonly onRetry: () => void
    /** Where the statics are served from (`statics/` at the repository root, mirrored to object storage). */
    readonly staticsBaseUrl: string
}

/** The last-resort failure: the shared error notice inside the whole document, drawn here because this boundary replaces the layout that would have drawn it. */
export const GlobalErrorNotice = (props: GlobalErrorNoticeProps) => (
    <html lang={props.lang}>
        <body>
            <GrammarRoot data-grammar-family="core">
                {/* The flow shell paints the page ground to the foot of the window: no layout above this boundary does. */}
                <WorkspaceShell
                    viewport="flow"
                    primaryLabel={props.words.title}
                    primary={
                        <ErrorNotice
                            title={props.words.title}
                            description={props.words.description}
                            homeLabel={props.words.home}
                            homeHref="/"
                            retryLabel={props.words.retry}
                            onRetry={props.onRetry}
                            staticsBaseUrl={props.staticsBaseUrl}
                        />
                    }
                />
            </GrammarRoot>
        </body>
    </html>
)
