import { defineConfigurableModule } from "@starci/nest-kit"
import type { LearningDisabledAccountsMessageOptions } from "./learning-disabled-accounts-message.options"

/** Defines the learning-disabled-accounts message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<LearningDisabledAccountsMessageOptions>()
