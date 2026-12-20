import { defineCapabilityModule } from "@starci/nest-kit"
import type { CareerContentProjectionOptions } from "./career-content.options"

/** Configurable-module base for `CareerContentProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CareerContentProjectionOptions>()
