import type {
    LessonCatalogLookup,
    LessonCatalogRef,
    LessonOutcomesLookup,
    LessonRubricRequest,
    OptionalLessonOutcomesView,
    OptionalLessonRubricView,
} from "./lesson-catalog.projection"

/**
 * Compatibility base adapting `LessonCatalogProjection`'s `get*` read methods to the `ProjectLessonPort` shape
 * (`lessons`, `rubricOf`) and the `EssentialsLessonSource` shape (`find`) used by callers binding the projection directly.
 */
export abstract class LessonCatalogPortBase {
    /** Reads published lessons from the local projection. */
    abstract getLessons(params: LessonCatalogLookup): Promise<ReadonlyMap<string, LessonCatalogRef>>

    /** Reads the projected rubric for a lesson. */
    abstract getRubric(request: LessonRubricRequest): Promise<OptionalLessonRubricView>

    /** Reads one projected lesson with what it teaches. */
    abstract getLessonOutcomes(lookup: LessonOutcomesLookup): Promise<OptionalLessonOutcomesView>

    /** Port alias delegating to `getLessonOutcomes`. */
    find(lookup: LessonOutcomesLookup): Promise<OptionalLessonOutcomesView> {
        return this.getLessonOutcomes(lookup)
    }

    /** Compatibility alias delegating to `getLessons`. */
    lessons(params: LessonCatalogLookup): Promise<ReadonlyMap<string, LessonCatalogRef>> {
        return this.getLessons(params)
    }

    /** Compatibility alias delegating to `getRubric`. */
    rubricOf(request: LessonRubricRequest): Promise<OptionalLessonRubricView> {
        return this.getRubric(request)
    }
}
