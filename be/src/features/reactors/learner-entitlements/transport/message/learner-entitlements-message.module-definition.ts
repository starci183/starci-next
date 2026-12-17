import { defineConfigurableModule } from "@starci/nest-kit"
import type { LearnerEntitlementsMessageOptions } from "./learner-entitlements-message.options"

/** Defines the learner-entitlements message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<LearnerEntitlementsMessageOptions>()
