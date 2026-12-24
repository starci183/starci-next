import { defineCapabilityModule } from "@starci/nest-kit"
import { IDENTITY_API_OPTIONS } from "./identity-api.decorators"
import type { IdentityApiModuleOptions } from "./identity-api.options"

/** The configurable-module base of the identity-api integration; `isGlobal` is decided by the app root. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<IdentityApiModuleOptions>({
    optionsInjectionToken: IDENTITY_API_OPTIONS,
})
