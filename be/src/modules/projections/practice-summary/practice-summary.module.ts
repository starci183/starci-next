import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./practice-summary.module-definition"
import { PracticeSummaryProjection } from "./practice-summary.projection"

@Module({})
/** Provides `PracticeSummaryProjection` backed by the `career` database. */
export class PracticeSummaryProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), PracticeSummaryProjection],
            exports: [PracticeSummaryProjection],
        }
    }
}
