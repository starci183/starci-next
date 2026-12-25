import { Module, type DynamicModule } from "@nestjs/common"
import { lessonDirectory } from "./lesson-directory.client"
import { LESSON_SOURCE } from "./lesson-source.port"
import { DEFAULT_TOPIC_CATALOG } from "./lesson-topic-catalog.policy"
import { LESSON_TOPIC_CATALOG } from "./lesson.decorators"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./lesson.module-definition"
import { LessonCatalogAnnouncementService } from "./lesson-catalog-announcement.service"
import { LessonContentService } from "./lesson-content.service"
import { LessonEntitlementService } from "./lesson-entitlement.service"
import { LessonImportService } from "./lesson-import.service"
import { LessonLinkService } from "./lesson-link.service"
import { LessonReadService } from "./lesson-read.service"
import { LessonRunnableService } from "./lesson-runnable.service"
import { LessonSourceService } from "./lesson-source.service"

@Module({})
/** The Lessons content capability: import of concept folders, the public projection and the server-side content port. */
export class LessonModule extends ConfigurableModuleClass {
    /** Registers the import, the learner reads and the content port. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                LessonImportService,
                LessonRunnableService,
                LessonCatalogAnnouncementService,
                LessonEntitlementService,
                LessonReadService,
                LessonContentService,
                LessonLinkService,
                LessonSourceService,
                { provide: LESSON_SOURCE, useValue: lessonDirectory },
                { provide: LESSON_TOPIC_CATALOG, useValue: options.topics ?? DEFAULT_TOPIC_CATALOG },
            ],
            exports: [
                LessonImportService,
                LessonCatalogAnnouncementService,
                LessonEntitlementService,
                LessonReadService,
                LessonContentService,
                LessonLinkService,
                LessonSourceService,
            ],
        }
    }
}
