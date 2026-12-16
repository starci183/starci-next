import { defineCapabilityModule } from "@starci/nest-kit"
import type { LearnerEntitlementsProjectionOptions } from "./learner-entitlements.options"

/** Configurable-module base for `LearnerEntitlementsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } =
    defineCapabilityModule<LearnerEntitlementsProjectionOptions>()
