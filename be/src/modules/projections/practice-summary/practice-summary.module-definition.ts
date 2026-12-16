import { defineCapabilityModule } from "@starci/nest-kit"
import type { PracticeSummaryProjectionOptions } from "./practice-summary.options"

/** Configurable-module base for `PracticeSummaryProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<PracticeSummaryProjectionOptions>()
