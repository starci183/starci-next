import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerNotificationsOptions } from "./career-notifications.options"

/** Defines the career-notifications reactor module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerNotificationsOptions>()
