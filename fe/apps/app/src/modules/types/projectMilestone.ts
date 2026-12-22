import type { DataSlot, ProjectMilestoneLabels, ProjectMilestoneView, SlotLabels } from "@starci-next/ui"

/** Column labels for the milestone concepts table. */
export interface ProjectMilestoneTableColumns {
    readonly state: string
    readonly lesson: string
}

/** The extra words of the milestone table: the legend under it. */
export type ProjectMilestoneTableLabels = {
    readonly legend: string
    readonly noLesson: string
    readonly columns: ProjectMilestoneTableColumns
    readonly conceptsEmpty: string
    readonly openEvidence: string
    readonly detailsLabel: string
    /** The title of the page when the milestone cannot be shown. */
    readonly fallbackTitle: string
    readonly runsSummary: string
    readonly howSummary: string
}

/** The concepts whose latest result failed, on top of the page: what failed and the way into the first of them. */
export type ProjectMilestoneAlert = { readonly title: string; readonly description: string; readonly conceptId: string }

/** Tally labels for the milestone progress ring. */
export interface ProjectMilestoneTallyLabels {
    readonly proved: string
    readonly practising: string
    readonly todo: string
    readonly ring: string
}

/** Resolved view data for {@link ProjectMilestoneBase}. */
export interface ProjectMilestoneData {
    readonly slot: DataSlot<ProjectMilestoneView>
    readonly placeholder: ProjectMilestoneView
    readonly slotLabels: SlotLabels
    readonly labels: ProjectMilestoneLabels
    readonly table: ProjectMilestoneTableLabels
    readonly isNotFound: boolean
    readonly isLocked: boolean
    readonly conceptHrefs: Readonly<Record<string, string>>
    readonly alert: ProjectMilestoneAlert | undefined
}

/** Actions handled by {@link ProjectMilestoneBase}. */
export interface ProjectMilestoneHandlers {
    readonly retry: () => void
    /** Goes to the plans from the notice of a locked milestone. */
    readonly openPlans: () => void
}

/** Props for {@link ProjectMilestoneBase}. */
export type ProjectMilestoneBaseProps = {
    readonly props: ProjectMilestoneData
    readonly on: ProjectMilestoneHandlers
}
