import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { CareerLabsModule } from "../../career-labs.module"
import { ConfigurableModuleClass } from "./career-labs-message.module-definition"
import { CareerCourseLabPublishedConsumer } from "./learning-course-lab-published.consumer"

@Module({
    imports: [CareerLabsModule.register({})],
    providers: [CareerCourseLabPublishedConsumer],
})
/** Message transport module of the career-labs reactor: consumes `learning.course-lab-published` in career-worker. */
export class CareerLabsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly courseLabConsumer: CareerCourseLabPublishedConsumer,
    ) {
        super()
    }

    /** Subscribes the lab consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.courseLabConsumer)
    }
}
