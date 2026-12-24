import { CareerCourseLabProjectionEntity } from "../../career-course-lab.projection-entity"
import { CareerHarnessPackProjectionEntity } from "../../career-harness-pack.projection-entity"
import { CareerLessonRunnableProjectionEntity } from "../../career-lesson-runnable.projection-entity"

/** TypeORM entity list for the `career-content` projection. */
export const careerContentEntities: ReadonlyArray<
    | typeof CareerHarnessPackProjectionEntity
    | typeof CareerLessonRunnableProjectionEntity
    | typeof CareerCourseLabProjectionEntity
> = [CareerHarnessPackProjectionEntity, CareerLessonRunnableProjectionEntity, CareerCourseLabProjectionEntity]
