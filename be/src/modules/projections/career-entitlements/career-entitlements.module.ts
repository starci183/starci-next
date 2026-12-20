import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./career-entitlements.module-definition"
import { CareerEntitlementsProjection } from "./career-entitlements.projection"

@Module({})
/** Provides `CareerEntitlementsProjection` backed by the `career` database. */
export class CareerEntitlementsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), CareerEntitlementsProjection],
            exports: [CareerEntitlementsProjection],
        }
    }
}
