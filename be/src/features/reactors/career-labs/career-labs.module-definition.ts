import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerLabsOptions } from "./career-labs.options"

/** Defines the career-labs reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerLabsOptions>()
