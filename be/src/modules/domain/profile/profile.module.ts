import { Module, type DynamicModule, type Provider } from "@nestjs/common"
import { PROFILE_EXPERIENCE } from "./profile-experience.port"
import { PROFILE_AVATAR_STORE } from "./profile-store.port"
import { ProfileCvService } from "./profile-cv.service"
import { ConfigurableModuleClass, OPTIONS_TYPE } from "./profile.module-definition"
import { ProfileService } from "./profile.service"
import { UnconfiguredAvatarStoreClient } from "./unconfigured-avatar-store.client"

@Module({})
/** The profile capability: the display name, the avatar, the goal and the CV link a learner shows. */
export class ProfileModule extends ConfigurableModuleClass {
    /** Registers the profile service and binds the experience source the app names and its object store, or the one that refuses uploads. */
    static register(options: typeof OPTIONS_TYPE): DynamicModule {
        const base = super.register(options)
        const storeClass = options.store ?? UnconfiguredAvatarStoreClient
        const store: Provider = { provide: PROFILE_AVATAR_STORE, useExisting: storeClass }
        return {
            ...base,
            providers: [
                ...(base.providers ?? []),
                storeClass,
                store,
                { provide: PROFILE_EXPERIENCE, useExisting: options.experience },
                ProfileService,
                ProfileCvService,
            ],
            exports: [ProfileService, ProfileCvService],
        }
    }
}
