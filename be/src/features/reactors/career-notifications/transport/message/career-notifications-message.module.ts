import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { CareerNotificationsModule } from "../../career-notifications.module"
import { CareerNotificationRequestedConsumer } from "./career-notification-requested.consumer"
import { ConfigurableModuleClass } from "./career-notifications-message.module-definition"

@Module({
    imports: [CareerNotificationsModule.register({})],
    providers: [CareerNotificationRequestedConsumer],
})
/** Message transport module registering the career notification reactor consumer. */
export class CareerNotificationsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: CareerNotificationRequestedConsumer,
    ) {
        super()
    }

    /** Subscribes the career notification consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.registerWithOptionalLink(this.consumer)
    }
}
