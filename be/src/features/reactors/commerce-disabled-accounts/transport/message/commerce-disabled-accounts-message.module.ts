import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { CommerceDisabledAccountsModule } from "../../commerce-disabled-accounts.module"
import { ConfigurableModuleClass } from "./commerce-disabled-accounts-message.module-definition"
import { CommerceAccountDisabledConsumer } from "./identity-account-disabled.consumer"

@Module({
    imports: [CommerceDisabledAccountsModule.register({})],
    providers: [CommerceAccountDisabledConsumer],
})
/** Message transport module of the commerce-disabled-accounts reactor, hosted by commerce-worker. */
export class CommerceDisabledAccountsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: CommerceAccountDisabledConsumer,
    ) {
        super()
    }

    /** Subscribes the consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.consumer)
    }
}
