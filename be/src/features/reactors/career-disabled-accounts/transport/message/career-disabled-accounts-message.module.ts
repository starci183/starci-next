import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { CareerDisabledAccountsModule } from "../../career-disabled-accounts.module"
import { ConfigurableModuleClass } from "./career-disabled-accounts-message.module-definition"
import { CareerAccountDisabledConsumer } from "./identity-account-disabled.consumer"

@Module({
    imports: [CareerDisabledAccountsModule.register({})],
    providers: [CareerAccountDisabledConsumer],
})
/** Message transport module of the career-disabled-accounts reactor, hosted by career-worker. */
export class CareerDisabledAccountsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: CareerAccountDisabledConsumer,
    ) {
        super()
    }

    /** Subscribes the consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.consumer)
    }
}
