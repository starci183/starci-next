import { GrammarRoot, WorkspaceShell } from "@starci/grammar/common"
import { NotFoundNotice } from "../NotFoundNotice"

type GlobalNotFoundNoticePropsWords = {
        readonly title: string
        readonly description: string
        readonly home: string
    }

/** The document language, the words of the missing address and its way home. */
type GlobalNotFoundNoticeProps = {
    readonly lang: string
    /** The catalog's words of the missing address: the title, the description and the way home. */
    readonly words: GlobalNotFoundNoticePropsWords
    /** The app's front door. */
    readonly homeHref: string
    /** Where the statics are served from (`statics/` at the repository root, mirrored to object storage). */
    readonly staticsBaseUrl: string
}

/** An address no locale segment caught: the shared not-found notice inside the whole document, drawn here because the root has no layout that would have drawn it. */
export const GlobalNotFoundNotice = (props: GlobalNotFoundNoticeProps) => (
    <html lang={props.lang}>
        <body>
            <GrammarRoot data-grammar-family="core">
                {/* The flow shell paints the page ground to the foot of the window: no layout above this boundary does. */}
                <WorkspaceShell
                    viewport="flow"
                    primaryLabel={props.words.title}
                    primary={
                        <NotFoundNotice
                            title={props.words.title}
                            description={props.words.description}
                            homeLabel={props.words.home}
                            homeHref={props.homeHref}
                            staticsBaseUrl={props.staticsBaseUrl}
                        />
                    }
                />
            </GrammarRoot>
        </body>
    </html>
)
