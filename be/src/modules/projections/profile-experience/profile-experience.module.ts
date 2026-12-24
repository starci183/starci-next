import { Module, type DynamicModule } from "@nestjs/common"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./profile-experience.module-definition"
import { ProfileExperienceProjection } from "./profile-experience.projection"

@Module({})
/** Provides `ProfileExperienceProjection` backed by the `identity` database. */
export class ProfileExperienceProjectionModule extends ConfigurableModuleClass {
    /** Registers the projection once per app. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        return {
            ...base,
            providers: [...(base.providers ?? []), ProfileExperienceProjection],
            exports: [ProfileExperienceProjection],
        }
    }
}
