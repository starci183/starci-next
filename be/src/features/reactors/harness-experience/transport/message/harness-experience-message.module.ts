import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { HarnessExperienceModule } from "../../harness-experience.module"
import { HarnessBuildProvedConsumer } from "./learning-harness-build-proved.consumer"
import { ConfigurableModuleClass } from "./harness-experience-message.module-definition"

@Module({
    imports: [HarnessExperienceModule.register({})],
    providers: [HarnessBuildProvedConsumer],
})
/** Message transport module registering the harness experience consumer. */
export class HarnessExperienceMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly provedConsumer: HarnessBuildProvedConsumer,
    ) {
        super()
    }

    /** Subscribes on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.provedConsumer)
    }
}
