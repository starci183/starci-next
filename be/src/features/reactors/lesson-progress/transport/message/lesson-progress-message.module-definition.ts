import { defineConfigurableModule } from "@starci/nest-kit"
import type { LessonProgressMessageOptions } from "./lesson-progress-message.options"

/** Defines the lesson-progress message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<LessonProgressMessageOptions>()
