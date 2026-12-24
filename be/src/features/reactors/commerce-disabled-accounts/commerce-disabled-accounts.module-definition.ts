import { defineConfigurableModule } from "@starci/nest-kit"
import type { CommerceDisabledAccountsOptions } from "./commerce-disabled-accounts.options"

/** Defines the commerce-disabled-accounts reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CommerceDisabledAccountsOptions>()
