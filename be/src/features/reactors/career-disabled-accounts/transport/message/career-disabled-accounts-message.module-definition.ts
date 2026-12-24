import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerDisabledAccountsMessageOptions } from "./career-disabled-accounts-message.options"

/** Defines the career-disabled-accounts message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerDisabledAccountsMessageOptions>()
