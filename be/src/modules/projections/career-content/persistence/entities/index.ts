import { CareerHarnessPackProjectionEntity } from "../../career-harness-pack.projection-entity"
import { CareerLessonRunnableProjectionEntity } from "../../career-lesson-runnable.projection-entity"

/** TypeORM entity list for the `career-content` projection. */
export const careerContentEntities: ReadonlyArray<
    typeof CareerHarnessPackProjectionEntity | typeof CareerLessonRunnableProjectionEntity
> = [CareerHarnessPackProjectionEntity, CareerLessonRunnableProjectionEntity]
