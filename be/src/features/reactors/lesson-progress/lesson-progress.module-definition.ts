import { defineConfigurableModule } from "@starci/nest-kit"
import type { LessonProgressOptions } from "./lesson-progress.options"

/** Defines the lesson-progress reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<LessonProgressOptions>()
