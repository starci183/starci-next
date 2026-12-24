/**
 * The Lessons content capability.
 *
 * Features read through `LessonReadService` (the catalog and the public projection) and the cli runs `LessonImportService`.
 * The server-side port for attempts and grading is `LessonContentService`, injected by class.
 */
export { LessonContentService } from "./lesson-content.service"
export { LessonEntitlementService } from "./lesson-entitlement.service"
export { LESSON_ERROR_KINDS, LessonError, LessonErrorCode } from "./errors/lesson.error"
export { LESSON_MESSAGES } from "./messages/lesson.messages"
export { lessonEntities } from "./persistence/entities"
export { LessonCatalogAnnouncementService } from "./lesson-catalog-announcement.service"
export { LessonImportService } from "./lesson-import.service"
export { LessonModule } from "./lesson.module"
export { LessonReadService } from "./lesson-read.service"
export { LessonSourceService } from "./lesson-source.service"
export type { LessonSourceTree } from "./lesson-source-tree.contracts"
export type {
    LessonActivity,
    LessonContent,
    LessonDifficulty,
    LessonLocale,
    LessonLocaleDocument,
    LessonOptionInsight,
    LessonPhase,
    LessonRootFile,
    LessonSection,
    LessonSimulation,
    LessonWorkspaceFile,
} from "./lesson.contracts"
export { PICKED_FEEDBACK_RELEASE } from "./lesson.contracts"
export type { LessonSourceFile } from "./lesson-import.contracts"
export { LESSON_ESSENCE_SECTION } from "./lesson-essential.contracts"
export type { LessonSourceArchive } from "./lesson-source-archive.policy"
export { sourceArchiveOf } from "./lesson-source-archive.policy"
export type { LessonTopicCatalog, LessonTopicStep } from "./lesson-topic.contracts"
export type { LessonTopicView } from "./lesson-topic-view.contracts"
export type {
    LessonActivityParams,
    LessonArchiveView,
    LessonCatalogItemView,
    LessonOpenerAnswerView,
    LessonOutline,
    LessonOutlineActivity,
    LessonPlan,
    LessonView,
} from "./lesson-read.contracts"
export { LESSON_OPENER_SIZE } from "./lesson-essential.policy"
