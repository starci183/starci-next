import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./career-content.module-definition"
import { CareerContentProjection } from "./career-content.projection"

@Module({})
/** Provides `CareerContentProjection` backed by the `career` database. */
export class CareerContentProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), CareerContentProjection],
            exports: [CareerContentProjection],
        }
    }
}
