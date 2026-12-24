import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerDisabledAccountsOptions } from "./career-disabled-accounts.options"

/** Defines the career-disabled-accounts reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerDisabledAccountsOptions>()
