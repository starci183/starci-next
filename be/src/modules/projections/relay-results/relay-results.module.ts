import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./relay-results.module-definition"
import { RelayResultsProjection } from "./relay-results.projection"

@Module({})
/** Provides `RelayResultsProjection` backed by the `core` database. */
export class RelayResultsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), RelayResultsProjection],
            exports: [RelayResultsProjection],
        }
    }
}
