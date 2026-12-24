import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./lesson-progress.module-definition"
import { LessonProgressProjection } from "./lesson-progress.projection"

@Module({})
/** Provides `LessonProgressProjection` backed by the `career` database. */
export class LessonProgressProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), LessonProgressProjection],
            exports: [LessonProgressProjection],
        }
    }
}
