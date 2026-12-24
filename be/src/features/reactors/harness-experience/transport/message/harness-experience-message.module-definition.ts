import { defineConfigurableModule } from "@starci/nest-kit"
import type { HarnessExperienceMessageOptions } from "./harness-experience-message.options"

/** Defines the harness-experience message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<HarnessExperienceMessageOptions>()
