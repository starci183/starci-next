import { defineConfigurableModule } from "@starci/nest-kit"
import type { AccountCliOptions } from "./account.options"

/** The configurable-module base of the account command group. */
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE } =
    defineConfigurableModule<AccountCliOptions>()
