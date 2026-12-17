import { defineCapabilityModule } from "@starci/nest-kit"
import type { AuthVerificationOptions } from "./auth-verification.options"

/** The configurable-module base of the auth-verification capability; `isGlobal` is decided by the app root. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<AuthVerificationOptions>()
