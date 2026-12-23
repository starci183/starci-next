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
    /** The chip of a concept whose latest result failed. */
    readonly failingChip: string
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

const blank = (width: number): string => "\u00a0".repeat(width)

/** The fake milestone with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_MILESTONE_PLACEHOLDER: ProjectMilestoneView = {
    title: blank(10),
    projectName: blank(6),
    intro: blank(20),
    stateLabel: blank(6),
    runState: undefined,
    runs: [
        {
            id: "placeholder",
            concept: blank(8),
            evidence: "",
            resultLabel: "",
            resultTone: "muted",
            levelLabel: "",
            when: "",
        },
    ],
    concepts: [1, 2, 3].map((index) => ({
        id: `placeholder-${index}`,
        label: blank(10),
        stateLabel: blank(6),
        runState: undefined,
        kindLabel: blank(6),
        proofLine: blank(12),
        lessonHref: "",
        lessonTitle: "",
        where: blank(8),
        comingSoon: false,
        chips: [],
        rejection: undefined,
        aiQuestion: "",
        relearnLabel: "",
        relearnHref: "",
        needsCodeRead: false,
    })),
}
