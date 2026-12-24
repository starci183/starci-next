import { defineCapabilityModule } from "@starci/nest-kit"
import type { LessonProgressProjectionOptions } from "./lesson-progress.options"

/** Configurable-module base for `LessonProgressProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<LessonProgressProjectionOptions>()
