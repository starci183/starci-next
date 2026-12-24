import { defineCapabilityModule } from "@starci/nest-kit"
import type { CoreDisabledAccountsProjectionOptions } from "./core-disabled-accounts.options"

/** Configurable-module base for `CoreDisabledAccountsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CoreDisabledAccountsProjectionOptions>()
