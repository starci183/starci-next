import { defineCapabilityModule } from "@starci/nest-kit"
import type { AppBusOptions } from "./bus.options"

/** The configurable-module base of `AppBusModule`; `isGlobal` is decided by the app root. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<AppBusOptions>()
