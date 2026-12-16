import { LessonEntitlementEntity } from "./lesson-entitlement.entity"
import { LessonTopicEntity } from "./lesson-topic.entity"
import { LessonVersionEntity } from "./lesson-version.entity"

export { LessonEntitlementEntity, LessonTopicEntity, LessonVersionEntity }

/** The entities of the lesson capability, named in CORE_ENTITIES of platform/database/entities.ts. */
export const lessonEntities: ReadonlyArray<new () => object> = [
    LessonVersionEntity,
    LessonTopicEntity,
    LessonEntitlementEntity,
]
