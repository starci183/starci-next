import type { PageHeaderContent, InlineStatusState } from "@starci/grammar/common"
import type { HarnessSectionView, HarnessTool, HarnessPageFailure } from "./harness"
import type { DataSlot, SlotLabels } from "@starci-next/ui"

/** The harness guide outline entry of the guide screen. */
export interface HarnessGuideOutlineEntry {
    readonly id: string
    readonly label: string
    readonly href: string
}

/** The harness guide probe view of the guide screen. */
export interface HarnessGuideProbeView {
    readonly id: string
    readonly title: string
    /** The title said as a verdict: a failing condition reads "not met: <title>", any other its title. */
    readonly headline: string
    readonly detail: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    readonly isFailing: boolean
    readonly fixLabel: string
    readonly fixHref: string
}

/** The harness guide doctor view of the guide screen. */
export interface HarnessGuideDoctorView {
    readonly command: string
    readonly ranAt: string
    readonly summary: string
    /** True when no condition fails and all stand alike (all passed, or none ran), so nothing is "left over". */
    readonly isEveryCondition: boolean
    readonly othersSummary: string
    readonly probes: ReadonlyArray<HarnessGuideProbeView>
}

/** The harness guide page view of the guide screen. */
export interface HarnessGuidePageView {
    readonly title: string
    readonly summary: string
    readonly tool: HarnessTool
    readonly sections: ReadonlyArray<HarnessSectionView>
    readonly outline: ReadonlyArray<HarnessGuideOutlineEntry>
    readonly doctor: HarnessGuideDoctorView
    /** The failing conditions this guide fixes, each leading to the section of the guide that shows the fix. */
    readonly fixing: ReadonlyArray<HarnessGuideProbeView>
}

/** The harness guide nav item of the guide screen. */
export interface HarnessGuideNavItem {
    readonly id: string
    readonly title: string
    readonly href: string
    readonly isCurrent: boolean
}

/** The harness guide labels of the guide screen. */
export interface HarnessGuideLabels {
    readonly navTitle: string
    readonly navEmpty: string
    readonly outlineTitle: string
    readonly outlineEmpty: string
    readonly toolDescription: string
    readonly doctorTitle: string
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
    readonly doctorEmpty: string
    readonly toolTitle: string
    readonly backLabel: string
}

/** The harness guide copy labels of the guide screen. */
export interface HarnessGuideCopyLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

/** The harness guide markdown labels of the guide screen. */
export interface HarnessGuideMarkdownLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
    readonly diagram: string
    readonly diagramError: string
    readonly table: string
}

/** The harness guide common labels of the guide screen. */
export interface HarnessGuideCommonLabels {
    readonly toolLabel: string
    readonly copy: HarnessGuideCopyLabels
    readonly markdown: HarnessGuideMarkdownLabels
}

/** The harness guide tool option of the guide screen. */
export interface HarnessGuideToolOption {
    readonly id: string
    readonly label: string
}

/** The harness guide data of the guide screen. */
export interface HarnessGuideData {
    readonly header: PageHeaderContent
    readonly guide: DataSlot<HarnessGuidePageView>
    readonly guidePlaceholder: HarnessGuidePageView
    readonly guides: ReadonlyArray<HarnessGuideNavItem>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessGuideLabels
    readonly common: HarnessGuideCommonLabels
    /** The two tools, as the switch shows them. */
    readonly toolOptions: readonly [HarnessGuideToolOption, HarnessGuideToolOption]
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
}

/** The harness guide handlers of the guide screen. */
export interface HarnessGuideHandlers {
    readonly retryGuide: () => void
    readonly chooseTool: (value: string) => void
}

/** Props for {@link HarnessGuideBase}: the resolved screen of one guide. */
export interface HarnessGuideBaseProps {
    readonly props: HarnessGuideData
    readonly on: HarnessGuideHandlers
}
