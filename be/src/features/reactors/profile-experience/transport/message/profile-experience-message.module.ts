import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { ProfileExperienceModule } from "../../profile-experience.module"
import { ProfileExperienceChangedConsumer } from "./career-experience-changed.consumer"
import { ConfigurableModuleClass } from "./profile-experience-message.module-definition"

@Module({
    imports: [ProfileExperienceModule.register({})],
    providers: [ProfileExperienceChangedConsumer],
})
/** Message transport module registering the consumer that keeps the CV current. */
export class ProfileExperienceMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: ProfileExperienceChangedConsumer,
    ) {
        super()
    }

    /** Subscribes the consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.consumer)
    }
}
