import { defineCapabilityModule } from "@starci/nest-kit"
import type { CareerEntitlementsProjectionOptions } from "./career-entitlements.options"

/** Configurable-module base for `CareerEntitlementsProjectionModule`. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<CareerEntitlementsProjectionOptions>()
