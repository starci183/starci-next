import { defineConfigurableModule } from "@starci/nest-kit"
import type { CommerceDisabledAccountsMessageOptions } from "./commerce-disabled-accounts-message.options"

/** Defines the commerce-disabled-accounts message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CommerceDisabledAccountsMessageOptions>()
