import type { PageHeaderContent, InlineStatusState } from "@starci/grammar/common"
import type { HarnessTool } from "./harness"
import type { DataSlot, SlotLabels } from "@starci-next/ui"

/** The harness guide item view of part 2 of the harness. */
export interface HarnessGuideItemView {
    readonly slug: string
    readonly title: string
    readonly summary: string
    readonly href: string
}

/** The harness probe item view of part 2 of the harness. */
export interface HarnessProbeItemView {
    readonly id: string
    readonly title: string
    readonly detail: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    readonly isFailing: boolean
    readonly fixLabel: string
    readonly fixHref: string
}

/** The harness doctor panel view of part 2 of the harness. */
export interface HarnessDoctorPanelView {
    readonly command: string
    readonly ranAt: string
    readonly summary: string
    readonly othersSummary: string
    readonly probes: ReadonlyArray<HarnessProbeItemView>
}

/** The harness trial item view of part 2 of the harness. */
export interface HarnessTrialItemView {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly shortcuts: string
    readonly verdict: string
    readonly state: InlineStatusState | undefined
    readonly cost: string
    readonly command: string
}

/** The harness use labels of part 2 of the harness. */
export interface HarnessUseLabels {
    readonly guidesTitle: string
    readonly guidesEmpty: string
    readonly doctorTitle: string
    readonly doctorCommandLabel: string
    readonly doctorCommandDescription: string
    readonly doctorEmpty: string
    readonly doctorOthersTitle: string
    readonly trialsTitle: string
    readonly trialsEmpty: string
    readonly trapColumn: string
    readonly shortcutsColumn: string
    readonly verdictColumn: string
    readonly costColumn: string
    readonly trialCommand: string
    readonly toolDescription: string
}

/** The harness use copy labels of part 2 of the harness. */
export interface HarnessUseCopyLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

/** The harness use common labels of part 2 of the harness. */
export interface HarnessUseCommonLabels {
    readonly toolLabel: string
    readonly copy: HarnessUseCopyLabels
}

/** The harness use tool option of part 2 of the harness. */
export interface HarnessUseToolOption {
    readonly id: string
    readonly label: string
}

/** The harness use data of part 2 of the harness. */
export interface HarnessUseData {
    readonly header: PageHeaderContent
    readonly guides: DataSlot<ReadonlyArray<HarnessGuideItemView>>
    readonly guidesPlaceholder: ReadonlyArray<HarnessGuideItemView>
    readonly doctor: DataSlot<HarnessDoctorPanelView>
    readonly doctorPlaceholder: HarnessDoctorPanelView
    readonly trials: DataSlot<ReadonlyArray<HarnessTrialItemView>>
    readonly trialsPlaceholder: ReadonlyArray<HarnessTrialItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessUseLabels
    readonly common: HarnessUseCommonLabels
    readonly tool: HarnessTool
    readonly toolOptions: ReadonlyArray<HarnessUseToolOption>
}

/** The harness use handlers of part 2 of the harness. */
export interface HarnessUseHandlers {
    readonly retryGuides: () => void
    readonly retryDoctor: () => void
    readonly retryTrials: () => void
    readonly chooseTool: (value: string) => void
}

/** Props for {@link HarnessUseBase}: the resolved screen of part 2. */
export interface HarnessUseBaseProps {
    readonly props: HarnessUseData
    readonly on: HarnessUseHandlers
}
