import type { ProjectDetailBusy, ProjectDetailFields, ProjectDetailLabels, ProjectDetailView, DataSlot, SlotLabels } from "@starci-next/ui"

/** The commands of the page. */
export type ProjectDetailCommands = {
    readonly retry: () => void
    readonly deployed: (value: string) => void
    readonly saveDeployed: () => void
    readonly repo: (value: string) => void
    /** Sends the address; false when it is not a GitHub repository, so nothing was sent. */
    readonly saveRepo: () => boolean
    readonly removeRepo: () => void
    readonly runProbes: () => void
    readonly sync: () => void
    readonly rotate: () => void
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
