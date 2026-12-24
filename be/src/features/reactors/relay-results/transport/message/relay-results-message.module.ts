import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { RelayResultsModule } from "../../relay-results.module"
import { HarnessResultRecordedConsumer } from "./career-harness-result-recorded.consumer"
import { LessonRunRecordedConsumer } from "./career-lesson-run-recorded.consumer"
import { ConfigurableModuleClass } from "./relay-results-message.module-definition"

@Module({
    imports: [RelayResultsModule.register({})],
    providers: [HarnessResultRecordedConsumer, LessonRunRecordedConsumer],
})
/** Message transport module registering the consumers of the results a paired device uploads. */
export class RelayResultsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly harnessConsumer: HarnessResultRecordedConsumer,
        private readonly lessonConsumer: LessonRunRecordedConsumer,
    ) {
        super()
    }

    /** Subscribes on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.harnessConsumer)
        await this.runner.register(this.lessonConsumer)
    }
}
