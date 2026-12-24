import { defineCapabilityModule } from "@starci/nest-kit"
import { LEARNING_API_OPTIONS } from "./learning-api.decorators"
import type { LearningApiModuleOptions } from "./learning-api.options"

/** The configurable-module base of the learning-api integration; `isGlobal` is decided by the app root. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<LearningApiModuleOptions>({
    optionsInjectionToken: LEARNING_API_OPTIONS,
})
