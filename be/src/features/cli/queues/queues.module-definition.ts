import { defineConfigurableModule } from "@starci/nest-kit"
import type { QueuesCliOptions } from "./queues.options"

/** The configurable-module base of the queues command group. */
export const { ConfigurableModuleClass, MODULE_OPTIONS_TOKEN, OPTIONS_TYPE } =
    defineConfigurableModule<QueuesCliOptions>()
