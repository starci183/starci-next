import { defineCapabilityModule } from "@starci/nest-kit"
import type { LessonCatalogProjectionOptions } from "./lesson-catalog.options"

/** Configurable-module base for `LessonCatalogProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<LessonCatalogProjectionOptions>()
