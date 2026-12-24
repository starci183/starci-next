import type { InlineStatusState } from "@starci/grammar/common"

import type { DataSlot, SlotLabels } from "@starci-next/ui"

/** One project as the list draws it, already in words. */
export type ProjectRowView = {
    readonly id: string
    readonly name: string
    readonly repo: string
    readonly kindLabel: string
    readonly milestone: string
    readonly proved: number
    readonly count: number
    readonly progress: string
    readonly ci: string
    readonly ciState: InlineStatusState | undefined
    readonly isProved: boolean
    readonly href: string
}

/** The four figures of the ribbon, as numbers. */
export type ProjectsFiguresView = {
    readonly proved: number
    readonly practising: number
    readonly milestonesDone: number
    readonly milestonesTotal: number
    readonly cvLines: number
}

/** The projects whose signed CI run is red: the notice on top, in words, with the way into the first of them. */
export type ProjectsCiAlert = { readonly title: string; readonly action: string; readonly href: string }

/** The projects as they are drawn: the ribbon figures, the list rows and the red CI notice, already in words. */
export type ProjectsListView = {
    readonly figures: ProjectsFiguresView
    readonly rows: ReadonlyArray<ProjectRowView>
    readonly ciAlert?: ProjectsCiAlert
}

/** The words of the four figures. */
export interface ProjectsFiguresLabels {
    readonly proved: string
    readonly practising: string
    readonly milestones: string
    readonly cv: string
}

/** The fixed words of the projects list. */
export type ProjectsListLabels = {
    readonly pageTitle: string
    readonly pageDescription: string
    readonly create: string
    readonly createHref: string
    readonly ribbonLabel: string
    readonly figures: ProjectsFiguresLabels
    readonly listLabel: string
    readonly progressLabel: string
    readonly emptyTitle: string
    readonly emptyText: string
    readonly addTitle: string
    readonly addText: string
    readonly addCommandLabel: string
    readonly ciFailedText: string
    readonly copy: string
    readonly copied: string
    readonly copyFailed: string
}

/** Resolved view data of the projects list block. */
export interface ProjectsListData {
    readonly slot: DataSlot<ProjectsListView>
    readonly placeholder: ProjectsListView
    readonly slotLabels: SlotLabels
    readonly labels: ProjectsListLabels
    readonly addCommand: string
}

/** Actions of the projects list block. */
export interface ProjectsListHandlers {
    readonly retry: () => void
}

/** Props for {@link ProjectsListBase}. */
export type ProjectsListBaseProps = {
    readonly props: ProjectsListData
    readonly on: ProjectsListHandlers
}
