import { Module } from "@nestjs/common"
import { DeliverCareerNotificationHandler } from "./application/deliver-career-notification.handler"
import { ConfigurableModuleClass } from "./career-notifications.module-definition"

@Module({
    providers: [DeliverCareerNotificationHandler],
})
/** Application module of the career-notifications reactor feature. */
export class CareerNotificationsModule extends ConfigurableModuleClass {}
