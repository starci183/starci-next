import { defineConfigurableModule } from "@starci/nest-kit"
import type { RelayResultsOptions } from "./relay-results.options"

/** Defines the relay-results reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<RelayResultsOptions>()
