import { Injectable } from "@nestjs/common"
import { LessonCatalogProjection } from "@modules/projections/lesson-catalog"
import type { ConceptLessonRef, ProjectRubric } from "./project.contracts"
import type { CatalogParams, RubricRequest } from "./project-params.contracts"
import type { ProjectLessonPort } from "./project-lesson.port"

@Injectable()
/** The lesson port over the local `LessonCatalogProjection` in DB `career`: zero cross-DB calls. */
export class LessonCatalogClient implements ProjectLessonPort {
    constructor(private readonly projection: LessonCatalogProjection) {}

    /** Every live lesson, titled in the locale, by id; a concept with no entry is still being written. */
    lessons(params: CatalogParams): Promise<ReadonlyMap<string, ConceptLessonRef>> {
        return this.projection.lessons(params)
    }

    /** The rubric of the first AI-graded activity the lesson requires; no criteria when it has none. */
    rubricOf(request: RubricRequest): Promise<ProjectRubric> {
        return this.projection.rubricOf(request)
    }
}
