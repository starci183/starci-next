import type { PageHeaderContent, InlineStatusState } from "@starci/grammar/common"
import type { DataSlot, SlotLabels } from "@starci-next/ui"
import type { HarnessTool } from "./harness"
import type { HarnessUseToolOption } from "./harnessUse"

/** One trap that tests an agent, as the table draws it. */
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

/** The words of the trials page. */
export interface HarnessTrialsLabels {
    readonly toolLabel: string
    readonly listTitle: string
    readonly trapColumn: string
    readonly shortcutsColumn: string
    readonly verdictColumn: string
    readonly costColumn: string
    /** Above the table: how a trap is run, and that the CLI asks before it spends. */
    readonly trialNote: string
    /** The accessible name of one trap's command. */
    readonly commandLabel: (title: string) => string
    /** The name the command passes, said under it: a narrow screen cuts the command in the middle. */
    readonly trapName: (name: string) => string
    readonly copy: string
    readonly copied: string
    readonly copyError: string
    /** The button of the empty page: opens the other tool. */
    readonly seeOther: string
}

/** The resolved data of the trials page. */
export interface HarnessTrialsData {
    readonly header: PageHeaderContent
    readonly trials: DataSlot<ReadonlyArray<HarnessTrialItemView>>
    readonly trialsPlaceholder: ReadonlyArray<HarnessTrialItemView>
    readonly slotLabels: SlotLabels
    readonly labels: HarnessTrialsLabels
    readonly tool: HarnessTool
    readonly otherTool: HarnessTool
    readonly toolOptions: ReadonlyArray<HarnessUseToolOption>
}

/** What the trials page can do. */
export interface HarnessTrialsHandlers {
    readonly retry: () => void
    readonly chooseTool: (value: string) => void
}

/** Props for {@link HarnessTrialsBase}: the resolved screen of the trials page. */
export interface HarnessTrialsBaseProps {
    readonly props: HarnessTrialsData
    readonly on: HarnessTrialsHandlers
}
