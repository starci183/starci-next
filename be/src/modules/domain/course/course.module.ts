import { Module, type DynamicModule } from "@nestjs/common"
import { CourseCaseService } from "./course-case.service"
import { CourseCatalogService } from "./course-catalog.service"
import { CourseLabService } from "./course-lab.service"
import { CourseRungService } from "./course-rung.service"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./course.module-definition"

@Module({})
/**
 * The course capability of Essentials v2: the lab@2 records, the course catalog, the learner's state in each case, the hints they opened and the ladder rungs.
 */
export class CourseModule extends ConfigurableModuleClass {
    /** Registers the lab reads, the case state, the ladder rungs and the catalog. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                CourseLabService,
                CourseCaseService,
                CourseRungService,
                CourseCatalogService,
            ],
            exports: [CourseLabService, CourseCaseService, CourseRungService, CourseCatalogService],
        }
    }
}
