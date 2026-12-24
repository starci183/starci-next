import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerLabsMessageOptions } from "./career-labs-message.options"

/** Defines the career-labs message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerLabsMessageOptions>()
