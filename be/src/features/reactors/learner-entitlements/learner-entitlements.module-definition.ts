import { defineConfigurableModule } from "@starci/nest-kit"
import type { LearnerEntitlementsOptions } from "./learner-entitlements.options"

/** Defines the learner-entitlements reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<LearnerEntitlementsOptions>()
