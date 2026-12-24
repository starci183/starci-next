import { defineCapabilityModule } from "@starci/nest-kit"
import type { CommerceDisabledAccountsProjectionOptions } from "./commerce-disabled-accounts.options"

/** Configurable-module base for `CommerceDisabledAccountsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CommerceDisabledAccountsProjectionOptions>()
