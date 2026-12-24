import { ProjectError, ProjectErrorCode } from "./errors/project.error"
import type { ConceptLessonRef, OptionalProjectRubric, ProjectRubric } from "./project.contracts"
import type { ProjectLessonPort } from "./project-lesson.port"

/** The locale a rubric is read in. */
type RubricLocale = Parameters<ProjectLessonPort["rubricOf"]>[0]["locale"]

/**
 * The criteria the lesson of a concept is graded with: none while the concept has no lesson yet. A lesson whose rubric the source
 * does not know is refused PROJECT_LESSON_UNAVAILABLE, never read as a lesson without one.
 */
export const criteriaOf = async (
    lessons: ProjectLessonPort,
    lesson: ConceptLessonRef | undefined,
    locale: RubricLocale,
): Promise<ProjectRubric["criteria"]> => {
    if (lesson === undefined) return []
    const rubric: OptionalProjectRubric = await lessons.rubricOf({ lesson, locale })
    if (rubric === null) throw new ProjectError({ code: ProjectErrorCode.LessonUnavailable })
    return rubric.criteria
}
