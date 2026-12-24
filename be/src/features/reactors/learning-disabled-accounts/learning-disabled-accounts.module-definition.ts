import { defineConfigurableModule } from "@starci/nest-kit"
import type { LearningDisabledAccountsOptions } from "./learning-disabled-accounts.options"

/** Defines the learning-disabled-accounts reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<LearningDisabledAccountsOptions>()
