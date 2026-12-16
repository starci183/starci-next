import { defineConfigurableModule } from "@starci/nest-kit"
import type { CareerNotificationsMessageOptions } from "./career-notifications-message.options"

/** Defines the career-notifications message transport module registration. */
export const { ConfigurableModuleClass } = defineConfigurableModule<CareerNotificationsMessageOptions>()
