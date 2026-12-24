import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { LearningDisabledAccountsModule } from "../../learning-disabled-accounts.module"
import { ConfigurableModuleClass } from "./learning-disabled-accounts-message.module-definition"
import { LearningAccountDisabledConsumer } from "./identity-account-disabled.consumer"

@Module({
    imports: [LearningDisabledAccountsModule.register({})],
    providers: [LearningAccountDisabledConsumer],
})
/** Message transport module of the learning-disabled-accounts reactor, hosted by learning-worker. */
export class LearningDisabledAccountsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: LearningAccountDisabledConsumer,
    ) {
        super()
    }

    /** Subscribes the consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.consumer)
    }
}
