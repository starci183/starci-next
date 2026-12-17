import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { CareerProjectionsModule } from "../../career-projections.module"
import { ConfigurableModuleClass } from "./career-projections-message.module-definition"
import { LessonCatalogUpdatedConsumer } from "./learning-lesson-catalog-updated.consumer"
import { PracticeUpdatedConsumer } from "./learning-practice-updated.consumer"

@Module({
    imports: [CareerProjectionsModule.register({})],
    providers: [PracticeUpdatedConsumer, LessonCatalogUpdatedConsumer],
})
/** Message transport module registering both career projection reactor consumers. */
export class CareerProjectionsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly practiceConsumer: PracticeUpdatedConsumer,
        private readonly lessonCatalogConsumer: LessonCatalogUpdatedConsumer,
    ) {
        super()
    }

    /** Subscribes both career projection consumers on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.practiceConsumer)
        await this.runner.register(this.lessonCatalogConsumer)
    }
}
