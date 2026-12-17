import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerProjectionsOptions } from "./career-projections.options"

/** Defines the career-projections reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerProjectionsOptions>()
