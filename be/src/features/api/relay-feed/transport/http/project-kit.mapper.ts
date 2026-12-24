import type { ProjectKitView } from "@modules/domain/project"
import type { ProjectKitResponse } from "./dto/project-kit.response"

/** The kit as the door answers it, field by field so nothing else of a stored document can travel. */
export const toProjectKitResponse = (kit: ProjectKitView): ProjectKitResponse => ({
    files: kit.files.map(({ path, text, sha256 }) => ({ path, text, sha256 })),
    milestones: kit.milestones.map(({ id, concepts }) => ({ id, concepts: [...concepts] })),
    defaultMilestone: kit.defaultMilestone,
})
