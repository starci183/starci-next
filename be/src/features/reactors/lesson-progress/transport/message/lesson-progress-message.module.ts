import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { LessonProgressModule } from "../../lesson-progress.module"
import { LessonProgressChangedConsumer } from "./learning-lesson-progress-changed.consumer"
import { ConfigurableModuleClass } from "./lesson-progress-message.module-definition"

@Module({
    imports: [LessonProgressModule.register({})],
    providers: [LessonProgressChangedConsumer],
})
/** Message transport module registering the consumer that keeps the proofs of the career database current. */
export class LessonProgressMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly consumer: LessonProgressChangedConsumer,
    ) {
        super()
    }

    /** Subscribes the consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.consumer)
    }
}
