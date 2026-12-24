import { Injectable } from "@nestjs/common"
import type { ConceptLessonRef, OptionalProjectRubric } from "./project.contracts"
import type { CatalogParams, RubricRequest } from "./project-params.contracts"
import type { ProjectLessonPort } from "./project-lesson.port"

@Injectable()
/** Default lesson port when no projection is bound: answers an empty catalog, and that it knows no rubric. */
export class NoLessonsClient implements ProjectLessonPort {
    /** Answers an empty lesson map. */
    lessons(_params: CatalogParams): Promise<ReadonlyMap<string, ConceptLessonRef>> {
        return Promise.resolve(new Map())
    }

    /** Answers that the rubric is not known. */
    rubricOf(_request: RubricRequest): Promise<OptionalProjectRubric> {
        return Promise.resolve(null)
    }
}
