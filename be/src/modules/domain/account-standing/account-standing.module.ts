import { Module, type DynamicModule } from "@nestjs/common"
import { AccountDisabledAnnouncementService } from "./account-disabled-announcement.service"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./account-standing.module-definition"

@Module({})
/** Announces the standing of accounts to the services that do not hold them, over the `identity` database. */
export class AccountStandingModule extends ConfigurableModuleClass {
    /** Registers the capability once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), AccountDisabledAnnouncementService],
            exports: [AccountDisabledAnnouncementService],
        }
    }
}
