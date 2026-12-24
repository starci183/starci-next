import { defineCapabilityModule } from "@starci/nest-kit"
import { CAREER_READS_OPTIONS } from "./career-reads.decorators"
import type { CareerReadsOptions } from "./career-reads.options"

/** The configurable-module base of the career-reads integration; `isGlobal` is decided by the app root. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CareerReadsOptions>({
    optionsInjectionToken: CAREER_READS_OPTIONS,
})
