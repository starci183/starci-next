import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./learner-entitlements.module-definition"
import { LearnerEntitlementsProjection } from "./learner-entitlements.projection"

@Module({})
/** Provides `LearnerEntitlementsProjection` backed by the `core` database. */
export class LearnerEntitlementsProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), LearnerEntitlementsProjection],
            exports: [LearnerEntitlementsProjection],
        }
    }
}
