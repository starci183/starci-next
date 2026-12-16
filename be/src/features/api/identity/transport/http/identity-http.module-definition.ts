import { defineConfigurableModule } from "@starci/nest-kit"
import type { IdentityHttpOptions } from "./identity-http.options"

/** The configurable-module base of the identity HTTP transport. */
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE } =
    defineConfigurableModule<IdentityHttpOptions>()
