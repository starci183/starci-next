import { defineConfigurableModule } from "@starci/nest-kit"
import type { RelayFeedHttpOptions } from "./relay-feed-http.options"

/** Defines the relay feed HTTP transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<RelayFeedHttpOptions>()
