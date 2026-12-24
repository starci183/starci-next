import { defineConfigurableModule } from "@starci/nest-kit"
import type { ProjectStreakOptions } from "./project-streak.options"

/** Defines the project-streak reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<ProjectStreakOptions>()
