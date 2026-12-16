import {
    CopyField,
    Page,
    Pane,
    PaneGrid,
    PaneSection,
    Section,
    Select,
    Stack,
    Switch,
    type ListRowData,
    type PageHeaderContent,
} from "@starci/grammar/common"
import { RichMarkdown, SlotView } from "@starci-next/ui"
import { slotFrameOf, type DataSlot, type HarnessSectionView, type HarnessTool, type SlotLabels } from "@/modules/types"

type HarnessUseTone = "success" | "danger" | "muted" | "accent" | "warning"

interface HarnessGuideOutlineEntry {
    readonly id: string
    readonly label: string
    readonly href: string
}

interface HarnessGuideProbeView {
    readonly id: string
    readonly title: string
    readonly detail: string
    readonly outcome: string
    readonly tone: HarnessUseTone
    readonly isFailing: boolean
    readonly fixLabel: string
    readonly fixHref: string
}

interface HarnessGuideDoctorView {
    readonly command: string
    readonly ranAt: string
    readonly summary: string
    readonly probes: ReadonlyArray<HarnessGuideProbeView>
}

interface HarnessGuidePageView {
    readonly title: string
    readonly summary: string
    readonly tool: HarnessTool
    readonly sections: ReadonlyArray<HarnessSectionView>
    readonly outline: ReadonlyArray<HarnessGuideOutlineEntry>
    readonly doctor: HarnessGuideDoctorView
}

interface HarnessGuideNavItem {
    readonly id: string
    readonly title: string
    readonly href: string
    readonly isCurrent: boolean
}

interface HarnessGuideLabels {
    readonly navTitle: string
    readonly navEmpty: string
    readonly outlineTitle: string
    readonly outlineEmpty: string
    readonly toolDescription: string
    readonly doctorTitle: string
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
    readonly doctorEmpty: string
    readonly doctorOnlyFailingLabel: string
    readonly doctorOnlyFailingDescription: string
}

interface HarnessGuideCopyLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

interface HarnessGuideMarkdownLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
    readonly diagram: string
    readonly diagramError: string
    readonly table: string
}

interface HarnessGuideCommonLabels {
    readonly toolLabel: string
    readonly copy: HarnessGuideCopyLabels
    readonly markdown: HarnessGuideMarkdownLabels
}

interface HarnessGuideToolOption {
    readonly id: string
    readonly label: string
}

interface HarnessGuideData {
    readonly header: PageHeaderContent
    readonly guide: DataSlot<HarnessGuidePageView>
    readonly guidePlaceholder: HarnessGuidePageView
    readonly guides: ReadonlyArray<HarnessGuideNavItem>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessGuideLabels
    readonly common: HarnessGuideCommonLabels
    readonly toolOptions: ReadonlyArray<HarnessGuideToolOption>
    readonly isOnlyFailing: boolean
}

interface HarnessGuideHandlers {
    readonly retryGuide: () => void
    readonly chooseTool: (value: string) => void
    readonly setOnlyFailing: (isOnlyFailing: boolean) => void
}

/** Props for {@link HarnessGuideBase}: the resolved screen of one guide. */
export interface HarnessGuideBaseProps {
    readonly props: HarnessGuideData
    readonly on: HarnessGuideHandlers
}

interface OutlineAsideProps {
    readonly view: HarnessGuidePageView
    readonly guide: HarnessGuideBaseProps
    readonly isLoading: boolean
}

interface DoctorAsideProps {
    readonly view: HarnessGuideDoctorView
    readonly guide: HarnessGuideBaseProps
    readonly isLoading: boolean
}

const probeRowOf = (probe: HarnessGuideProbeView): ListRowData => ({
    id: probe.id,
    title: probe.title,
    ...(probe.detail === "" ? {} : { description: probe.detail }),
    badges: [{ label: probe.outcome, tone: probe.tone, isDot: true }],
    ...(probe.fixHref === "" ? {} : { action: { label: probe.fixLabel, href: probe.fixHref } }),
})

const OutlineAside = (props: OutlineAsideProps) => {
    const { labels, common, toolOptions } = props.guide.props
    return (
        <Stack gap="region">
            <Section
                kind="list"
                title={labels.outlineTitle}
                headingLevel={2}
                isLoading={props.isLoading}
                items={props.view.outline.map((entry, index) => ({
                    id: entry.id,
                    title: entry.label,
                    leading: { position: index + 1 },
                    href: entry.href,
                }))}
                empty={labels.outlineEmpty}
            />
            <Section title={common.toolLabel} headingLevel={2} caption={labels.toolDescription} isLoading={props.isLoading}>
                <Select
                    label={common.toolLabel}
                    isLabelHidden
                    appearance="compact"
                    options={toolOptions}
                    value={props.view.tool}
                    onValueChange={(tool) => {
                        if (tool !== null) props.guide.on.chooseTool(tool)
                    }}
                />
            </Section>
        </Stack>
    )
}

const DoctorAside = (props: DoctorAsideProps) => {
    const { labels, common, isOnlyFailing } = props.guide.props
    return (
        <Stack gap="section">
            <Section
                title={labels.doctorTitle}
                headingLevel={2}
                fact={props.view.summary}
                meta={props.view.ranAt}
                isLoading={props.isLoading}
            >
                <Stack gap="inline">
                    <CopyField
                        label={labels.doctorCommandLabel}
                        description={labels.doctorCommandDescription}
                        value={props.view.command}
                        copyLabel={common.copy.copy}
                        copiedLabel={common.copy.copied}
                        copyErrorLabel={common.copy.copyError}
                        isLoading={props.isLoading}
                    />
                    <Switch
                        label={labels.doctorOnlyFailingLabel}
                        description={labels.doctorOnlyFailingDescription}
                        isSelected={isOnlyFailing}
                        onSelectedChange={props.guide.on.setOnlyFailing}
                        isLoading={props.isLoading}
                    />
                </Stack>
            </Section>
            <Section
                kind="list"
                ariaLabel={labels.doctorTitle}
                isLoading={props.isLoading}
                items={props.view.probes
                    .filter((probe) => !isOnlyFailing || probe.isFailing)
                    .map((probe) => probeRowOf(probe))}
                empty={labels.doctorEmpty}
            />
        </Stack>
    )
}

const navRowOf = (guide: HarnessGuideNavItem): ListRowData => ({
    id: guide.id,
    title: guide.title,
    href: guide.href,
    ...(guide.isCurrent ? { state: "informative" as const } : {}),
})

/** Draws one guide of part 2 as three panes of one read: guides nav, markdown sections, and outline with doctor panel. */
export const HarnessGuideBase = (props: HarnessGuideBaseProps) => {
    const { labels, common, guides, header } = props.props
    const navItems = guides.map((guide) => navRowOf(guide))
    const { isLoading, aside } = slotFrameOf(props.props.guide, props.props.guidePlaceholder, {
        aside: (view, loading) => (
            <Stack gap="region">
                <OutlineAside view={view} guide={props} isLoading={loading} />
                <DoctorAside view={view.doctor} guide={props} isLoading={loading} />
            </Stack>
        ),
        asideFallback: null,
    })
    return (
        <Page chrome="panes" layout="workspace" header={header} isLoading={isLoading}>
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
                            isLoading={isLoading}
                            items={navItems}
                            empty={labels.navEmpty}
                        />
                    </PaneSection>
                </Pane>
                <Pane area="main" scroll label={labels.outlineTitle}>
                    <PaneSection gap="section">
                        <SlotView
                            slot={props.props.guide}
                            placeholder={props.props.guidePlaceholder}
                            labels={props.props.slotLabels}
                            onRetry={props.on.retryGuide}
                            render={(view, loading) => (
                                <Stack gap="region">
                                    {view.sections.map((section) => (
                                        <Section
                                            key={section.id}
                                            id={section.id}
                                            title={section.title}
                                            headingLevel={2}
                                            isLoading={loading}
                                        >
                                            <RichMarkdown
                                                source={section.markdown}
                                                labels={common.markdown}
                                                isLoading={loading}
                                            />
                                        </Section>
                                    ))}
                                </Stack>
                            )}
                        />
                    </PaneSection>
                </Pane>
                <Pane area="aside" scroll label={labels.doctorTitle}>
                    <PaneSection gap="section">{aside}</PaneSection>
                </Pane>
            </PaneGrid>
        </Page>
    )
}
