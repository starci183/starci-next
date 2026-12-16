import { Module, type OnModuleInit } from "@nestjs/common"
import { BusConsumerRegistry } from "@modules/integrations/bus"
import { ConfigurableModuleClass } from "./career-projections.module-definition"
import { LessonCatalogUpdatedConsumer } from "./lesson-catalog-updated.consumer"
import { PracticeUpdatedConsumer } from "./practice-updated.consumer"

@Module({
    providers: [PracticeUpdatedConsumer, LessonCatalogUpdatedConsumer],
})
/** Registers the career projection reactor consumers with `BusConsumerRegistry` in `career-worker`. */
export class CareerProjectionsReactorModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        private readonly registry: BusConsumerRegistry,
        private readonly practiceConsumer: PracticeUpdatedConsumer,
        private readonly lessonCatalogConsumer: LessonCatalogUpdatedConsumer,
    ) {
        super()
    }

    /** Subscribes both career projection consumers on module startup. */
    async onModuleInit(): Promise<void> {
        await this.registry.register(this.practiceConsumer)
        await this.registry.register(this.lessonCatalogConsumer)
    }
}
