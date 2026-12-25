import type { PageHeaderContent, InlineStatusState, ListRowData } from "@starci/grammar/common"
import type { DataSlot, SlotLabels } from "@starci-next/ui"
import type { HarnessPageFailure, HarnessStepView } from "./harness"

/** One stage row in the build stages list. */
export interface HarnessStageItemView {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly count: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    readonly isSelected: boolean
    readonly href: string
}

/** The list row of one stage of a build. */
export const stageRowOf = (stage: HarnessStageItemView): ListRowData => ({
    id: stage.id,
    title: stage.title,
    description: stage.summary,
    ...(stage.state === undefined ? {} : { badges: [{ label: stage.outcome, state: stage.state }] }),
    meta: { text: stage.state === undefined ? `${stage.count} · ${stage.outcome}` : stage.count },
    href: stage.href,
    ...(stage.isSelected ? { isCurrent: true } : {}),
})

/** One e2e test case row in the selected stage. */
export interface HarnessCaseItemView {
    readonly id: string
    readonly title: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    readonly isOpen: boolean
}

/** Selected stage details including cases, log lines, and step guides. */
export interface HarnessSelectedStageView {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly position: string
    readonly count: string
    readonly outcome: string
    readonly state: InlineStatusState | undefined
    /** When the stage last ran, in words; empty when it never did. */
    readonly ranAt: string
    readonly isLocked: boolean
    /** Why the newest run was red, said once for the stage; empty while no case is red. */
    readonly why: string
    readonly cases: ReadonlyArray<HarnessCaseItemView>
    readonly log: ReadonlyArray<string>
    readonly steps: ReadonlyArray<HarnessStepView>
}

/** Bound repository metadata for a harness build. */
export interface HarnessBuildRepositoryView {
    readonly isBound: boolean
    readonly name: string
    readonly audience: string
}

/** Full resolved view data for a single harness build screen. */
export interface HarnessBuildScreenView {
    readonly id: string
    readonly title: string
    readonly summary: string
    readonly keys: string
    readonly repository: HarnessBuildRepositoryView
    readonly pullCommand: string
    readonly ranAt: string
    readonly stages: ReadonlyArray<HarnessStageItemView>
    readonly selected: HarnessSelectedStageView
}

/** Copy-field action labels. */
export interface HarnessBuildCopyLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
}

/** Markdown renderer labels. */
export interface HarnessBuildMarkdownLabels {
    readonly copy: string
    readonly copied: string
    readonly copyError: string
    readonly diagram: string
    readonly diagramError: string
    readonly table: string
}

/** Shared labels needed by the build screen. */
export interface HarnessBuildCommonLabels {
    readonly copy: HarnessBuildCopyLabels
    readonly markdown: HarnessBuildMarkdownLabels
}

/** Screen-specific copy labels for {@link HarnessBuildBase}. */
export interface HarnessBuildLabels {
    readonly stagesTitle: string
    readonly pullLabel: string
    readonly pullDescription: string
    readonly casesTitle: string
    readonly caseColumn: string
    readonly outcomeColumn: string
    readonly whyTitle: string
    readonly filterLabel: string
    readonly filterAll: string
    readonly filterOpen: string
    readonly casesEmpty: string
    readonly casesAllGreen: string
    readonly showAllCases: string
    readonly logTitle: string
    readonly stepsTitle: string
    readonly lockedTitle: string
    readonly lockedText: string
    readonly keysLabel: string
    readonly repoTitle: string
    /** The same row once a repository is connected: the thing, no longer the task. */
    readonly repoBoundTitle: string
    readonly repoText: string
    readonly repoBound: string
    readonly repoUnbound: string
    readonly repoField: string
    readonly repoPlaceholder: string
    readonly repoBind: string
    readonly repoFailed: string
    readonly repoMissing: string
    readonly repoAudienceLabel: string
    readonly repoAudienceDescription: string
    readonly repoCancel: string
    readonly closeLabel: string
}

/** Resolved view data for {@link HarnessBuildBase}. */
export interface HarnessBuildData {
    readonly header: PageHeaderContent
    readonly slot: DataSlot<HarnessBuildScreenView>
    readonly placeholder: HarnessBuildScreenView
    readonly slotLabels: SlotLabels
    readonly backLabel: string
    readonly backHref: string
    readonly pageNotice: HarnessPageFailure | undefined
    readonly labels: HarnessBuildLabels
    readonly common: HarnessBuildCommonLabels
    readonly isOnlyOpen: boolean
    readonly repository: string
    readonly isBinding: boolean
    /** What went wrong with the last bind: the field was empty, or the server refused it. */
    readonly bindProblem: "missing" | "failed" | undefined
    readonly isRepositoryOpen: boolean
}

/** Actions handled by {@link HarnessBuildBase}. */
export interface HarnessBuildHandlers {
    readonly retry: () => void
    readonly setOnlyOpen: (isOnlyOpen: boolean) => void
    readonly changeRepository: (repository: string) => void
    readonly bind: () => void
    readonly openRepository: (isOpen: boolean) => void
    readonly moreStepsLabel: (n: number) => string
    readonly stepPosition: (n: number, total: number) => string
}

/** Props for {@link HarnessBuildBase}: the resolved screen of one build. */
export interface HarnessBuildBaseProps {
    readonly props: HarnessBuildData
    readonly on: HarnessBuildHandlers
}
