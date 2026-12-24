import { defineConfigurableModule } from "@starci/nest-kit"
import type { PurchaseCliOptions } from "./purchase.options"

/** The configurable-module base of the purchase command group. */
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE } =
    defineConfigurableModule<PurchaseCliOptions>()
