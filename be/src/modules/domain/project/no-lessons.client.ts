import { Injectable } from "@nestjs/common"
import type { ConceptLessonRef, ProjectRubric } from "./project.contracts"
import type { CatalogParams, RubricRequest } from "./project-params.contracts"
import type { ProjectLessonPort } from "./project-lesson.port"

@Injectable()
/** Default lesson port when no projection is bound: answers empty catalog and rubric. */
export class NoLessonsClient implements ProjectLessonPort {
    /** Answers an empty lesson map. */
    lessons(_params: CatalogParams): Promise<ReadonlyMap<string, ConceptLessonRef>> {
        return Promise.resolve(new Map())
    }

    /** Answers an empty rubric. */
    rubricOf(_request: RubricRequest): Promise<ProjectRubric> {
        return Promise.resolve({ criteria: [] })
    }
}
