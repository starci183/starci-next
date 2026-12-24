import {
    EmptyNotice,
    Page,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { DocReader, DocSections, SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type HarnessSectionView, type SlotLabels, HarnessPageFailure } from "@/modules/types"

interface HarnessDocOutlineEntry {
    readonly id: string
    readonly label: string
    readonly href: string
}

interface HarnessDocPageView {
    readonly title: string
    readonly summary: string
    readonly sections: ReadonlyArray<HarnessSectionView>
    readonly outline: ReadonlyArray<HarnessDocOutlineEntry>
}

interface HarnessDocNavItem {
    readonly id: string
    readonly title: string
    readonly href: string
    readonly isCurrent: boolean
}

interface HarnessDocLabels {
    readonly navTitle: string
    readonly navEmpty: string
    readonly outlineTitle: string
    readonly outlineEmpty: string
    readonly backLabel: string
}

interface HarnessDocMarkdownLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
    readonly diagram: string
    readonly diagramError: string
    readonly table: string
}

interface HarnessDocCommonLabels {
    readonly markdown: HarnessDocMarkdownLabels
}

interface HarnessDocData {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<HarnessDocPageView>
    readonly placeholder: HarnessDocPageView
    readonly slotLabels: SlotLabels
    readonly labels: HarnessDocLabels
    readonly docs: ReadonlyArray<HarnessDocNavItem>
    readonly common: HarnessDocCommonLabels
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
}

interface HarnessDocHandlers {
    readonly retry: () => void
}

/** Props for {@link HarnessDocBase}: the resolved screen of one article. */
export interface HarnessDocBaseProps {
    readonly props: HarnessDocData
    readonly on: HarnessDocHandlers
}

const docNavItemOf = (doc: HarnessDocNavItem): ListRowData =>
    doc.isCurrent
        ? { id: doc.id, title: doc.title, href: doc.href, isCurrent: true }
        : { id: doc.id, title: doc.title, href: doc.href }

/** Draws one article of part 3 as a document: articles list, anchored markdown sections, and outline. */
export const HarnessDocBase = (props: HarnessDocBaseProps) => {
    const { labels, common, docs, header, slot, placeholder, slotLabels, pageNotice } = props.props
    const { isLoading, aside } = slotFrameOf(slot, placeholder, {
        aside: (view) => view.outline,
        asideFallback: [],
    })
    // An article that could not be read is the whole page: the title stays, one notice says it once and holds the ways out.
    if (pageNotice !== undefined) {
        return (
            <Page header={header}>
                <EmptyNotice scope="page" isError {...pageNotice} />
            </Page>
        )
    }
    return (
        <Page header={header} isLoading={isLoading}>
            <DocReader
                navTitle={labels.navTitle}
                navEmpty={labels.navEmpty}
                nav={docs.map((doc) => docNavItemOf(doc))}
                outlineTitle={labels.outlineTitle}
                outline={aside}
                isLoading={isLoading}
            >
                <SlotView
                    onRetry={props.on.retry}
                    labels={slotLabels}
                    placeholder={placeholder}
                    slot={slot}
                    render={(view, loading) => (
                        <DocSections sections={view.sections} labels={common.markdown} isLoading={loading} />
                    )}
                />
            </DocReader>
        </Page>
    )
}
