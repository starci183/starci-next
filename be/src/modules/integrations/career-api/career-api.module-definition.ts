import { defineCapabilityModule } from "@starci/nest-kit"
import { CAREER_API_OPTIONS } from "./career-api.decorators"
import type { CareerApiModuleOptions } from "./career-api.options"

/** The configurable-module base of the career-api integration; `isGlobal` is decided by the app root. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CareerApiModuleOptions>({
    optionsInjectionToken: CAREER_API_OPTIONS,
})
