import { defineConfigurableModule } from "@starci/nest-kit"
import type { HarnessExperienceOptions } from "./harness-experience.options"

/** Defines the harness-experience reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<HarnessExperienceOptions>()
