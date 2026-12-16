import { defineCapabilityModule } from "@starci/nest-kit"
import type { EventBusOptions } from "./event-bus.options"

/** Generated configurable module base for the platform event-bus facade. */
export const { ConfigurableModuleClass, OPTIONS_TYPE } = defineCapabilityModule<EventBusOptions>()
