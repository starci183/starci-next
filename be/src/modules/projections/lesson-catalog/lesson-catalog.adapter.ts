import type {
    LessonCatalogLookup,
    LessonCatalogRef,
    LessonRubricRequest,
    LessonRubricView,
} from "./lesson-catalog.projection"

/**
 * Compatibility base adapting `LessonCatalogProjection`'s `get*` read methods to the `ProjectLessonPort` shape
 * (`lessons`, `rubricOf`) used by callers binding the projection directly.
 */
export abstract class LessonCatalogPortBase {
    /** Reads published lessons from the local projection. */
    abstract getLessons(params: LessonCatalogLookup): Promise<ReadonlyMap<string, LessonCatalogRef>>

    /** Reads the projected rubric for a lesson. */
    abstract getRubric(request: LessonRubricRequest): Promise<LessonRubricView>

    /** Compatibility alias delegating to `getLessons`. */
    lessons(params: LessonCatalogLookup): Promise<ReadonlyMap<string, LessonCatalogRef>> {
        return this.getLessons(params)
    }

    /** Compatibility alias delegating to `getRubric`. */
    rubricOf(request: LessonRubricRequest): Promise<LessonRubricView> {
        return this.getRubric(request)
    }
}
