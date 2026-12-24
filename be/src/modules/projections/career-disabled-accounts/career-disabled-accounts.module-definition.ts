import { defineCapabilityModule } from "@starci/nest-kit"
import type { CareerDisabledAccountsProjectionOptions } from "./career-disabled-accounts.options"

/** Configurable-module base for `CareerDisabledAccountsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CareerDisabledAccountsProjectionOptions>()
