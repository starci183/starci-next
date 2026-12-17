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
}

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
    readonly staticsBaseUrl: string
    readonly tally: ProjectMilestoneTallyLabels
}

/** Actions handled by {@link ProjectMilestoneBase}. */
export interface ProjectMilestoneHandlers {
    readonly retry: () => void
}

/** Props for {@link ProjectMilestoneBase}. */
export type ProjectMilestoneBaseProps = {
    readonly props: ProjectMilestoneData
    readonly on: ProjectMilestoneHandlers
}
