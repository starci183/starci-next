import { defineCapabilityModule } from "@starci/nest-kit"
import type { AccountStandingOptions } from "./account-standing.options"

/** Configurable-module base for `AccountStandingModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<AccountStandingOptions>()
