import { Module, type OnModuleInit } from "@nestjs/common"
import { BusConsumerRegistry } from "@modules/integrations/bus"
import { LessonCatalogUpdatedConsumer } from "./lesson-catalog-updated.consumer"
import { PracticeUpdatedConsumer } from "./practice-updated.consumer"

@Module({
    providers: [PracticeUpdatedConsumer, LessonCatalogUpdatedConsumer],
})
/** Registers the career projection reactor consumers with `BusConsumerRegistry` in `career-worker`. */
export class CareerProjectionsReactorModule implements OnModuleInit {
    constructor(
        private readonly registry: BusConsumerRegistry,
        private readonly practiceConsumer: PracticeUpdatedConsumer,
        private readonly lessonCatalogConsumer: LessonCatalogUpdatedConsumer,
    ) {}

    /** Subscribes both career projection consumers on module startup. */
    async onModuleInit(): Promise<void> {
        await this.registry.register(this.practiceConsumer)
        await this.registry.register(this.lessonCatalogConsumer)
    }
}
