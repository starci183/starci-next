import { Page, Section, SearchField, type ListRowData, type PageHeaderContent } from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import type { DataSlot, SlotLabels } from "@/modules/types"

/** One article item in the docs list. */
export interface HarnessDocItemView {
    readonly slug: string
    readonly title: string
    readonly summary: string
    readonly href: string
}

/** Copy labels for {@link HarnessDocsBase}. */
export interface HarnessDocsLabels {
    readonly listTitle: string
    readonly empty: string
    readonly filterLabel: string
    readonly filterPlaceholder: string
    readonly clearLabel: string
}

/** Resolved view data for {@link HarnessDocsBase}. */
export interface HarnessDocsData {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<ReadonlyArray<HarnessDocItemView>>
    readonly placeholder: ReadonlyArray<HarnessDocItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessDocsLabels
    readonly query: string
}

/** Actions handled by {@link HarnessDocsBase}. */
export interface HarnessDocsHandlers {
    readonly retry: () => void
    readonly search: (query: string) => void
}

/** Props for {@link HarnessDocsBase}: the resolved screen of the list of articles. */
export interface HarnessDocsBaseProps {
    readonly props: HarnessDocsData
    readonly on: HarnessDocsHandlers
}

/** One article as a row: its title and summary. */
const docRowOf = (doc: HarnessDocItemView): ListRowData => ({
    id: doc.slug,
    title: doc.title,
    description: doc.summary,
    href: doc.href,
})

/** Draws the articles of part 3 as one flat list. */
export const HarnessDocsBase = (props: HarnessDocsBaseProps) => {
    const { labels, query } = props.props
    return (
        <Page header={props.props.header}>
            <SlotView
                slot={props.props.slot}
                placeholder={props.props.placeholder}
                labels={props.props.slotLabels}
                onRetry={props.on.retry}
                render={(docs, isLoading) => (
                    <Section
                        kind="list"
                        title={labels.listTitle}
                        headingLevel={2}
                        count={docs.length}
                        isLoading={isLoading}
                        filter={
                            <SearchField
                                label={labels.filterLabel}
                                isLabelHidden
                                placeholder={labels.filterPlaceholder}
                                value={query}
                                onValueChange={props.on.search}
                                onClear={() => props.on.search("")}
                                clearLabel={labels.clearLabel}
                                measure="toolbar"
                            />
                        }
                        items={docs.map((doc) => docRowOf(doc))}
                        empty={labels.empty}
                    />
                )}
            />
        </Page>
    )
}
