import type { ProjectLocale } from "@modules/domain/project"

/** What previews the CV line of a concept or a milestone of a project takes. */
export interface GetProjectCvPreviewRequest {
    /** The projectId. */
    readonly projectId: string
    /** The conceptId, or null/undefined when a milestone is named. */
    readonly conceptId?: string | null | undefined
    /** The milestoneId, or null/undefined when a concept is named. */
    readonly milestoneId?: string | null | undefined
    /** The locale. */
    readonly locale: ProjectLocale
}
