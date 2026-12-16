import { Module } from "@nestjs/common"
import { RecomputeLessonCatalogHandler } from "./application/recompute-lesson-catalog.handler"
import { RecomputePracticeSummaryHandler } from "./application/recompute-practice-summary.handler"
import { ConfigurableModuleClass } from "./career-projections.module-definition"

@Module({
    providers: [RecomputeLessonCatalogHandler, RecomputePracticeSummaryHandler],
})
/** Application module of the career-projections reactor feature. */
export class CareerProjectionsModule extends ConfigurableModuleClass {}
