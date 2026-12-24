import { EmptyNotice, Page, Section, SearchField, type ListRowData, type PageHeaderContent } from "@starci/grammar/common"
import { SlotView } from "@starci-next/ui"
import type { DataSlot, SlotLabels, HarnessPageEmpty, HarnessPageFailure } from "@/modules/types"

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
    readonly noMatch: string
    readonly backLabel: string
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
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
    readonly pageEmpty: HarnessPageEmpty | undefined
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

/** Draws the articles of part 3 as one flat list; the whole page says it when it has none or could not be read. */
export const HarnessDocsBase = (props: HarnessDocsBaseProps) => {
    const { labels, query, header, slot, slotLabels, pageNotice, pageEmpty } = props.props
    if (pageNotice !== undefined) {
        return (
            <Page header={header} measure="reading">
                <EmptyNotice scope="page" isError {...pageNotice} />
            </Page>
        )
    }
    if (pageEmpty !== undefined) {
        return (
            <Page header={header} measure="reading">
                <EmptyNotice scope="page" {...pageEmpty} actionEndArrow />
            </Page>
        )
    }
    return (
        <Page header={header} measure="reading">
            <SlotView
                slot={slot}
                placeholder={props.props.placeholder}
                labels={slotLabels}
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
                        empty={
                            <EmptyNotice
                                mark="none"
                                message={labels.noMatch}
                                actionLabel={labels.clearLabel}
                                actionVariant="border"
                                onAction={() => props.on.search("")}
                            />
                        }
                    />
                )}
            />
        </Page>
    )
}
