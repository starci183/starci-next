import { Module, type DynamicModule, type Type } from "@nestjs/common"
import { DISABLED_ACCOUNTS } from "@modules/domain/identity"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./disabled-accounts.module-definition"
import type { DisabledAccountsDatabase } from "./disabled-accounts.options"
import {
    CareerDisabledAccountsProjection,
    CommerceDisabledAccountsProjection,
    CoreDisabledAccountsProjection,
    DisabledAccountsProjection,
} from "./disabled-accounts.projection"

/** The binding of the projection to each database that holds a copy. */
const PROJECTION_OF: Readonly<Record<DisabledAccountsDatabase, Type<DisabledAccountsProjection>>> = {
    core: CoreDisabledAccountsProjection,
    commerce: CommerceDisabledAccountsProjection,
    career: CareerDisabledAccountsProjection,
}

@Module({})
/** Provides `DisabledAccountsProjection` over the app's own database, and binds it as the port the guard and the token lookups ask. */
export class DisabledAccountsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                { provide: DisabledAccountsProjection, useClass: PROJECTION_OF[options.database] },
                { provide: DISABLED_ACCOUNTS, useExisting: DisabledAccountsProjection },
            ],
            exports: [DisabledAccountsProjection, DISABLED_ACCOUNTS],
        }
    }
}
