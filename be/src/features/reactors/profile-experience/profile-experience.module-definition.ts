import { defineConfigurableModule } from "@starci/nest-kit"
import type { ProfileExperienceOptions } from "./profile-experience.options"

/** Defines the profile-experience reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<ProfileExperienceOptions>()
