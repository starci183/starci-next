/** One file of the starter kit. */
export interface ProjectKitFileResponse {
    /** The path under the kit. */
    readonly path: string
    /** The text of the file. */
    readonly text: string
    /** The sha256 of the text, in hex. */
    readonly sha256: string
}

/** One milestone and the concepts whose e2e flows belong to it. */
export interface ProjectKitMilestoneResponse {
    /** The milestone id. */
    readonly id: string
    /** The concept ids. */
    readonly concepts: ReadonlyArray<string>
}

/** The body the project kit door answers: what `starci-relay init` checks and writes. */
export interface ProjectKitResponse {
    /** The files of the kit. */
    readonly files: ReadonlyArray<ProjectKitFileResponse>
    /** The milestones in catalog order. */
    readonly milestones: ReadonlyArray<ProjectKitMilestoneResponse>
    /** The milestone a new project starts with, or null. */
    readonly defaultMilestone: string | null
}
