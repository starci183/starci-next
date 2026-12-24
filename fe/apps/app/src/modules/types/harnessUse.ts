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
    /** The title said as a verdict: a failing condition reads "not met: <title>", any other its title. */
    readonly headline: string
    readonly detail: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    readonly isFailing: boolean
    readonly fixLabel: string
    readonly fixHref: string
}

/** The harness doctor panel view of a guide page. */
export interface HarnessDoctorPanelView {
    readonly command: string
    readonly ranAt: string
    readonly summary: string
    /** True when no condition fails and all stand alike (all passed, or none ran), so nothing is "left over". */
    readonly isEveryCondition: boolean
    readonly othersSummary: string
    readonly probes: ReadonlyArray<HarnessProbeItemView>
}

/** What the newest check of the machine says first: the condition to fix, never run, or how many conditions stand. */
export interface HarnessVerdictView {
    readonly tone: "negative" | "informative" | "affirmative"
    readonly title: string
    /** The reason behind the title; empty when the title says it all. */
    readonly description: string
    readonly fixLabel: string
    /** The guide that fixes it; empty when there is nothing to fix or no guide for it. */
    readonly fixHref: string
}

/** The check of the learner's machine on the Use page. */
export interface HarnessMachineView {
    /** Undefined when the server names no condition for this tool. */
    readonly verdict: HarnessVerdictView | undefined
    readonly command: string
    readonly commandLabel: string
    readonly commandDescription: string
    /** The conditions that fail besides the one the verdict names. */
    readonly alsoFailing: ReadonlyArray<HarnessProbeItemView>
    /** The conditions that passed or were not run. */
    readonly others: ReadonlyArray<HarnessProbeItemView>
    /** True when `others` is every condition and all stand alike (all passed, or none ran), so nothing is "left over". */
    readonly isEveryCondition: boolean
    readonly othersSummary: string
}

/** The one notice of a tool the server has nothing for yet. */
export interface HarnessNothingView {
    readonly message: string
    readonly description: string
    readonly actionLabel: string
    readonly otherTool: HarnessTool
}

/** The harness use labels of part 2 of the harness. */
export interface HarnessUseLabels {
    readonly guidesTitle: string
    readonly guidesEmpty: string
    readonly doctorEmpty: string
    readonly alsoFailingTitle: string
    readonly doctorOthersTitle: string
    readonly conditionsTitle: string
    readonly trialsLink: string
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

/** One tool of the picker, with the name of its logo in the Core set. */
export interface HarnessUseToolOption {
    readonly value: HarnessTool
    readonly label: string
    readonly logo: "claude" | "openai"
}

/** The harness use data of part 2 of the harness. */
export interface HarnessUseData {
    readonly header: PageHeaderContent
    readonly guides: DataSlot<ReadonlyArray<HarnessGuideItemView>>
    readonly guidesPlaceholder: ReadonlyArray<HarnessGuideItemView>
    readonly machine: DataSlot<HarnessMachineView>
    readonly machinePlaceholder: HarnessMachineView
    /** Set when both reads settled with nothing for this tool: it stands in place of every region. */
    readonly nothing: HarnessNothingView | undefined
    readonly trialsHref: string
    readonly slotLabels: SlotLabels
    readonly labels: HarnessUseLabels
    readonly common: HarnessUseCommonLabels
    readonly tool: HarnessTool
    readonly toolOptions: ReadonlyArray<HarnessUseToolOption>
}

/** The harness use handlers of part 2 of the harness. */
export interface HarnessUseHandlers {
    readonly retryGuides: () => void
    readonly retryMachine: () => void
    readonly chooseTool: (value: string) => void
}

/** Props for {@link HarnessUseBase}: the resolved screen of part 2. */
export interface HarnessUseBaseProps {
    readonly props: HarnessUseData
    readonly on: HarnessUseHandlers
}
