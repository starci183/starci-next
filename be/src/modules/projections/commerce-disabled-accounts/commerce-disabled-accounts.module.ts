import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./commerce-disabled-accounts.module-definition"
import { CommerceDisabledAccountsProjection } from "./commerce-disabled-accounts.projection"

@Module({})
/** Provides `CommerceDisabledAccountsProjection` backed by the `commerce` database. */
export class CommerceDisabledAccountsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), CommerceDisabledAccountsProjection],
            exports: [CommerceDisabledAccountsProjection],
        }
    }
}
