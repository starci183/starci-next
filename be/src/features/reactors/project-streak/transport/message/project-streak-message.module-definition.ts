import { defineConfigurableModule } from "@starci/nest-kit"
import type { ProjectStreakMessageOptions } from "./project-streak-message.options"

/** Defines the project-streak message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<ProjectStreakMessageOptions>()
