import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerProjectionsMessageOptions } from "./career-projections-message.options"

/** Defines the career-projections message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerProjectionsMessageOptions>()
