import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./core-disabled-accounts.module-definition"
import { CoreDisabledAccountsProjection } from "./core-disabled-accounts.projection"

@Module({})
/** Provides `CoreDisabledAccountsProjection` backed by the `core` database. */
export class CoreDisabledAccountsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), CoreDisabledAccountsProjection],
            exports: [CoreDisabledAccountsProjection],
        }
    }
}
