import { defineCapabilityModule } from "@starci/nest-kit"
import type { DisabledAccountsProjectionOptions } from "./disabled-accounts.options"

/** Configurable-module base for `DisabledAccountsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<DisabledAccountsProjectionOptions>()
