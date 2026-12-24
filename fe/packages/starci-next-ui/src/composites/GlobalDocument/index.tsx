import { GrammarRoot, WorkspaceShell } from "@starci/grammar/common"
import type { ReactNode } from "react"
import { bodyClassName, THEME_CLASS_NAMES } from "./classNames"

/** The language and theme of a document that replaces the layout, and what stands in it. */
type GlobalDocumentProps = {
    readonly lang: string
    /** The theme of the reader, unknown until the browser has answered: this document stands above the theme provider. */
    readonly theme?: "light" | "dark" | undefined
    /** The name of the page's one region. */
    readonly label: string
    /** The font-loader class of `<body>`; this document stands in for the root layout. */
    readonly typeface?: string | undefined
    readonly content: ReactNode
}

/** The whole document of a global page: no layout stands above it, so it draws the root and the page ground itself. */
export const GlobalDocument = (props: GlobalDocumentProps) => (
    <html lang={props.lang} className={props.theme && THEME_CLASS_NAMES[props.theme]}>
        <body className={bodyClassName(props.typeface)}>
            <GrammarRoot data-grammar-family="core">
                {/* The flow shell paints the page ground to the foot of the window: no layout above this boundary does. */}
                <WorkspaceShell viewport="flow" primaryLabel={props.label} primary={props.content} />
            </GrammarRoot>
        </body>
    </html>
)
