import { LessonCatalogProjectionEntity } from "./lesson-catalog.projection-entity"

/** TypeORM entity list for `lesson-catalog` projection. */
export const lessonCatalogProjectionEntities: ReadonlyArray<typeof LessonCatalogProjectionEntity> = [
    LessonCatalogProjectionEntity,
]

export { LessonCatalogProjectionEntity } from "./lesson-catalog.projection-entity"
export { LessonCatalogProjectionModule } from "./lesson-catalog.module"
export type { LessonCatalogProjectionOptions } from "./lesson-catalog.options"
export { LessonCatalogProjection } from "./lesson-catalog.projection"
export type { LessonMetaView, RecomputeLessonCatalogParams } from "./lesson-catalog.projection"
