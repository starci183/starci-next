import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { ProjectStreakModule } from "../../project-streak.module"
import { CareerProjectRunAcceptedConsumer } from "./career-project-run-accepted.consumer"
import { ConfigurableModuleClass } from "./project-streak-message.module-definition"

@Module({
    imports: [ProjectStreakModule.register({})],
    providers: [CareerProjectRunAcceptedConsumer],
})
/** Message transport module registering the project streak reactor consumer. */
export class ProjectStreakMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: CareerProjectRunAcceptedConsumer,
    ) {
        super()
    }

    /** Subscribes the accepted project run consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.consumer)
    }
}
