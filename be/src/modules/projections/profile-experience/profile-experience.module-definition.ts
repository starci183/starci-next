import { defineCapabilityModule } from "@starci/nest-kit"
import type { ProfileExperienceProjectionOptions } from "./profile-experience.options"

/** Configurable-module base for `ProfileExperienceProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<ProfileExperienceProjectionOptions>()
