import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./career-content.module-definition"
import { CareerContentProjection } from "./career-content.projection"
import { CareerCourseLabProjection } from "./career-course-lab.projection"

@Module({})
/** Provides `CareerContentProjection` and `CareerCourseLabProjection`, backed by the `career` database. */
export class CareerContentProjectionModule extends ConfigurableModuleClass {
    /** Registers the projections once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), CareerContentProjection, CareerCourseLabProjection],
            exports: [CareerContentProjection, CareerCourseLabProjection],
        }
    }
}
