import { defineCapabilityModule } from "@starci/nest-kit"
import type { RelayResultsProjectionOptions } from "./relay-results.options"

/** Configurable-module base for `RelayResultsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<RelayResultsProjectionOptions>()
