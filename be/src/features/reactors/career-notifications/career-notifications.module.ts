import { Module, type OnModuleInit } from "@nestjs/common"
import { BusConsumerRegistry } from "@modules/integrations/bus"
import { CareerNotificationRequestedConsumer } from "./career-notification-requested.consumer"
import { ConfigurableModuleClass } from "./career-notifications.module-definition"

@Module({
    providers: [CareerNotificationRequestedConsumer],
})
/** Registers the career notification reactor consumer with `BusConsumerRegistry` in `learning-worker`. */
export class CareerNotificationsReactorModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        private readonly registry: BusConsumerRegistry,
        private readonly consumer: CareerNotificationRequestedConsumer,
    ) {
        super()
    }

    /** Subscribes the career notification consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.registry.register(this.consumer)
    }
}
