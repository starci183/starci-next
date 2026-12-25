import type { InlineStatusState } from "@starci/grammar/common"
import type { DataSlot, SlotLabels } from "@starci-next/ui"

/** The state chip of a started pattern: its word and how it is drawn. */
export interface PracticePatternProgressView {
    readonly label: string
    readonly state: InlineStatusState
}

/** One pattern as the list draws it. */
export interface PracticePatternItemView {
    readonly id: string
    readonly title: string
    readonly position: number
    readonly description: string
    /** How far a started pattern is; one not started has no chip. */
    readonly progress: PracticePatternProgressView | undefined
    readonly acceptedCount: number
    readonly problemCount: number
    readonly href: string
}

/** The problem the learner left unfinished, in words. */
export interface PracticeResumeView {
    readonly title: string
    readonly description: string
    readonly href: string
}

/** The words of the catalog screen. */
export interface PracticeCatalogLabels {
    readonly listTitle: string
    readonly listCaption: string
    readonly listLabel: string
    readonly searchLabel: string
    readonly searchPlaceholder: string
    readonly filterLabel: string
    readonly noMatchTitle: string
    readonly clearFilters: string
    readonly readinessTitle: string
    readonly readinessSummary: string
    readonly readinessText: string
    readonly resumeTitle: string
    readonly resumeAction: string
    readonly aboutLabel: string
    readonly gradingTitle: string
    readonly gradingSummary: string
    readonly grading: ReadonlyArray<string>
    readonly firstTitle: string
    readonly firstText: string
    readonly errorTitle: string
    /** Under the empty notice: why the list is empty and what the learner can do meanwhile. */
    readonly emptyText: string
    readonly emptyAction: string
    readonly emptyHref: string
}

/** A header command that leads to a problem. */
export interface PracticeCatalogLinkAction {
    readonly label: string
    readonly href: string
}

/** A header command of a failed read; the body draws the retry. */
export interface PracticeCatalogRetryAction {
    readonly label: string
    readonly retry: true
}

/** The one header command. */
export type PracticeCatalogHeaderAction = PracticeCatalogLinkAction | PracticeCatalogRetryAction

/** The page header: title, facts and command. */
export interface PracticeCatalogHeader {
    readonly title: string
    readonly meta: string
    readonly action: PracticeCatalogHeaderAction | null
}

/** One filter chip with its count. */
export interface PracticeCatalogFilterOption {
    readonly value: string
    readonly label: string
    readonly count: number
}

/** Everything the catalog draws, resolved. */
export interface PracticeCatalogData {
    readonly header: PracticeCatalogHeader
    readonly slot: DataSlot<ReadonlyArray<PracticePatternItemView>>
    readonly placeholder: ReadonlyArray<PracticePatternItemView>
    readonly slotLabels: SlotLabels
    readonly errorDescription: string
    readonly labels: PracticeCatalogLabels
    readonly resume: PracticeResumeView | null
    readonly isFirstVisit: boolean
    readonly query: string
    readonly filter: "all" | "doing" | "new" | "done"
    readonly filterOptions: ReadonlyArray<PracticeCatalogFilterOption>
}

/** What the reader can do on the catalog. */
export interface PracticeCatalogHandlers {
    readonly retry: () => void
    readonly setQuery: (value: string) => void
    readonly setFilter: (value: string) => void
    readonly clearFilters: () => void
}

/** Props for {@link PracticeCatalogBase}: the resolved screen of the catalog. */
export interface PracticeCatalogBaseProps {
    readonly props: PracticeCatalogData
    readonly on: PracticeCatalogHandlers
}
