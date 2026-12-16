import {
    Page,
    Pane,
    PaneGrid,
    PaneSection,
    Section,
    Stack,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { RichMarkdown, SlotView } from "@starci-next/ui"
import type { DataSlot, HarnessSectionView, SlotLabels } from "@/modules/types"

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
        ? { id: doc.id, title: doc.title, href: doc.href, state: "informative" }
        : { id: doc.id, title: doc.title, href: doc.href }

interface DocBodyProps {
    readonly sections: ReadonlyArray<HarnessSectionView>
    readonly labels: HarnessDocMarkdownLabels
    readonly isLoading: boolean
}

const DocBody = (props: DocBodyProps) => (
    <Stack gap="region">
        {props.sections.map((section) => (
            <Section key={section.id} id={section.id} title={section.title} headingLevel={2} isLoading={props.isLoading}>
                <RichMarkdown source={section.markdown} labels={props.labels} isLoading={props.isLoading} />
            </Section>
        ))}
    </Stack>
)

const outlineItemsOf = (outline: ReadonlyArray<HarnessDocOutlineEntry>): ReadonlyArray<ListRowData> =>
    outline.map((entry, index) => ({
        id: entry.id,
        title: entry.label,
        leading: { position: index + 1 },
        href: entry.href,
    }))

/** Draws one article of part 3 as three panes: articles list, anchored markdown sections, and outline. */
export const HarnessDocBase = (props: HarnessDocBaseProps) => {
    const { labels, common, docs, header, slot, placeholder, slotLabels } = props.props
    return (
        <SlotView
            asideFallback={null}
            onRetry={props.on.retry}
            labels={slotLabels}
            placeholder={placeholder}
            slot={slot}
            render={(view, isLoading) => (
                <DocBody sections={view.sections} labels={common.markdown} isLoading={isLoading} />
            )}
            aside={(view, isLoading) => (
                <Section
                    kind="list"
                    title={labels.outlineTitle}
                    headingLevel={2}
                    isLoading={isLoading}
                    items={outlineItemsOf(view.outline)}
                    empty={labels.outlineEmpty}
                />
            )}
            frame={(parts) => (
                <Page chrome="panes" layout="workspace" header={header} isLoading={parts.isLoading}>
                    <PaneGrid
                        label={labels.outlineTitle}
                        areas={{ base: ["main", "aside", "nav"], wide: ["nav main aside"] }}
                        columns={{ base: ["fill"], wide: ["standard", "fill", "standard"] }}
                        rows={{ base: ["auto", "fill", "auto"], wide: ["fill"] }}
                    >
                        <Pane area="nav" scroll label={labels.navTitle}>
                            <PaneSection gap="section">
                                <Section
                                    kind="list"
                                    title={labels.navTitle}
                                    headingLevel={2}
                                    isLoading={parts.isLoading}
                                    items={docs.map((doc) => docNavItemOf(doc))}
                                    empty={labels.navEmpty}
                                />
                            </PaneSection>
                        </Pane>
                        <Pane area="main" scroll label={labels.outlineTitle}>
                            <PaneSection gap="section">{parts.body}</PaneSection>
                        </Pane>
                        <Pane area="aside" scroll label={labels.outlineTitle}>
                            <PaneSection gap="section">{parts.aside}</PaneSection>
                        </Pane>
                    </PaneGrid>
                </Page>
            )}
        />
    )
}
