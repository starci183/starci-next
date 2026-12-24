import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./career-disabled-accounts.module-definition"
import { CareerDisabledAccountsProjection } from "./career-disabled-accounts.projection"

@Module({})
/** Provides `CareerDisabledAccountsProjection` backed by the `career` database. */
export class CareerDisabledAccountsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), CareerDisabledAccountsProjection],
            exports: [CareerDisabledAccountsProjection],
        }
    }
}
