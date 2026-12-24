import type { ReactNode } from "react"
import { DocsFrame, EmptyNotice, Section, TableOfContents, type ListRowData } from "@starci/grammar/common"

/** One line of the outline: the section it jumps to. */
export interface DocReaderOutlineEntry {
    readonly id: string
    readonly label: string
}

type DocReaderProps = {
    readonly navTitle: string
    readonly navEmpty: string
    /** The other documents, the open one marked current. */
    readonly nav: readonly ListRowData[]
    readonly outlineTitle: string
    readonly outline: readonly DocReaderOutlineEntry[]
    readonly isLoading: boolean
    readonly children: ReactNode
}

/** The reading frame of a document: the other documents beside it, the text, and its outline when it has one. */
export const DocReader = (props: DocReaderProps) => (
    <DocsFrame
        navigationLabel={props.navTitle}
        navigation={
            <Section
                kind="list"
                title={props.navTitle}
                headingLevel={2}
                isLoading={props.isLoading}
                items={props.nav}
                empty={<EmptyNotice mark="none" message={props.navEmpty} />}
            />
        }
        asideLabel={props.outlineTitle}
        {...(props.outline.length === 0 ? {} : { aside: <TableOfContents title={props.outlineTitle} items={props.outline} /> })}
    >
        {props.children}
    </DocsFrame>
)
