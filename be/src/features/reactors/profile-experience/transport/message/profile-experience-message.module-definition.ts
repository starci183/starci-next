import { defineConfigurableModule } from "@starci/nest-kit"
import type { ProfileExperienceMessageOptions } from "./profile-experience-message.options"

/** Defines the profile-experience message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<ProfileExperienceMessageOptions>()
