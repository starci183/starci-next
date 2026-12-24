/** One file of the starter kit, as the content standard stored it. */
export interface ProjectKitFile {
    /** The path under the kit, such as `starci/project.yaml` or `ci/0-typescript.yml`. */
    readonly path: string
    /** The text of the file. */
    readonly text: string
    /** The sha256 of the text, in hex, which the reader checks before it writes anything. */
    readonly sha256: string
}

/** One milestone as the kit needs it: which e2e flows belong to it. */
export interface ProjectKitMilestone {
    /** The milestone id. */
    readonly id: string
    /** The concept ids it lists, in order. */
    readonly concepts: ReadonlyArray<string>
}

/** The starter kit of a learner project: its files and the milestones their e2e flows belong to. */
export interface ProjectKitView {
    /** Every file of the kit, in path order. */
    readonly files: ReadonlyArray<ProjectKitFile>
    /** The milestones in catalog order. */
    readonly milestones: ReadonlyArray<ProjectKitMilestone>
    /** The milestone a new project starts with, or null when the catalog names none. */
    readonly defaultMilestone: string | null
}
