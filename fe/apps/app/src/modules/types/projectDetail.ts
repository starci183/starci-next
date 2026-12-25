import type {
    ProjectDetailBusy,
    ProjectDetailFields,
    ProjectDetailLabels,
    ProjectDetailView,
    ProjectMachineView,
    RepoDialog,
    DataSlot,
    SlotLabels,
} from "@starci-next/ui"

/** The commands of the page. */
export type ProjectDetailCommands = {
    readonly retry: () => void
    readonly deployed: (value: string) => void
    readonly saveDeployed: () => Promise<boolean>
    readonly repo: (value: string) => void
    /** Sends the address; true once the server took it, false when it was not sent or was refused. */
    readonly saveRepo: () => boolean | Promise<boolean>
    /** Rejects when the removal is refused. */
    readonly removeRepo: () => Promise<void>
    /** Opens a dialog of the repository, or closes it. */
    readonly openRepoDialog: (dialog: RepoDialog) => void
    readonly runProbes: () => void
    readonly sync: () => void
    readonly rotate: () => Promise<void>
}

/** Resolved view data of the project page block. */
export interface ProjectDetailData {
    readonly slot: DataSlot<ProjectDetailView>
    readonly placeholder: ProjectDetailView
    readonly slotLabels: SlotLabels
    readonly labels: ProjectDetailLabels
    readonly fields: ProjectDetailFields
    readonly busy: ProjectDetailBusy
    readonly isNotFound: boolean
    /** The learner's machine; undefined while its read runs or failed. */
    readonly machine: ProjectMachineView | undefined
}

/** Props for {@link ProjectDetailBase}. */
export type ProjectDetailBaseProps = {
    readonly props: ProjectDetailData
    readonly on: ProjectDetailCommands
}

/** What a part of the page needs: the project, the words, the fields, the busy flags and the commands. */
export type ProjectDetailPartProps = {
    readonly view: ProjectDetailView
    readonly props: ProjectDetailBaseProps["props"]
    readonly on: ProjectDetailCommands
}

/** Blank text of the width the skeleton needs: non-breaking spaces carry no readable word into the page or the accessibility tree. */
const blank = (width: number): string => " ".repeat(width)

/** The fake project with the geometry of a settled one, drawn as a skeleton while the first read runs. */
export const PROJECT_DETAIL_PLACEHOLDER: ProjectDetailView = {
    title: blank(10),
    meta: `${blank(8)} · ${blank(8)}`,
    state: { label: blank(6), state: undefined },
    repo: blank(24),
    repoLabel: blank(16),
    milestones: [1, 2, 3].map((index) => ({
        id: `placeholder-${index}`,
        title: blank(10),
        meta: blank(8),
        provedCount: 0,
        conceptCount: 4,
        chip: { label: blank(6), state: undefined },
        href: "",
    })),
    runs: [1, 2].map((index) => ({
        id: `placeholder-${index}`,
        kind: blank(8),
        detail: blank(12),
        verdict: { label: blank(6), state: undefined },
        at: "",
    })),
    experience: [1, 2, 3].map((index) => ({ id: `placeholder-${index}`, title: blank(10), count: 0 })),
    probes: [],
    ci: { label: blank(6), state: undefined },
    ciLine: blank(12),
    deployedUrl: blank(20),
    summaries: { probes: blank(8), runs: blank(12), experience: blank(10) },
}
