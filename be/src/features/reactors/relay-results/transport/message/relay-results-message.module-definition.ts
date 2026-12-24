import { defineConfigurableModule } from "@starci/nest-kit"
import type { RelayResultsMessageOptions } from "./relay-results-message.options"

/** Defines the relay-results message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<RelayResultsMessageOptions>()
