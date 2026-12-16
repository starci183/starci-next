import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./lesson-catalog.module-definition"
import { LessonCatalogProjection } from "./lesson-catalog.projection"

@Module({})
/** Provides `LessonCatalogProjection` backed by the `career` database. */
export class LessonCatalogProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), LessonCatalogProjection],
            exports: [LessonCatalogProjection],
        }
    }
}
