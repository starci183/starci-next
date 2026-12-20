import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { CareerProjectionsModule } from "../../career-projections.module"
import { ConfigurableModuleClass } from "./career-projections-message.module-definition"
import { CareerEntitlementGrantedConsumer } from "./commerce-entitlement-granted.consumer"
import { CareerEntitlementRevokedConsumer } from "./commerce-entitlement-revoked.consumer"
import { CareerHarnessPackPublishedConsumer } from "./learning-harness-pack-published.consumer"
import { CareerLessonRunnablePublishedConsumer } from "./learning-lesson-runnable-published.consumer"
import { LessonCatalogUpdatedConsumer } from "./learning-lesson-catalog-updated.consumer"
import { PracticeUpdatedConsumer } from "./learning-practice-updated.consumer"

@Module({
    imports: [CareerProjectionsModule.register({})],
    providers: [
        PracticeUpdatedConsumer,
        LessonCatalogUpdatedConsumer,
        CareerEntitlementGrantedConsumer,
        CareerEntitlementRevokedConsumer,
        CareerHarnessPackPublishedConsumer,
        CareerLessonRunnablePublishedConsumer,
    ],
})
/** Message transport module registering the career projection reactor consumers (`learning.*`, including the harness and lesson content the relay serves, and `commerce.entitlement-*`). */
export class CareerProjectionsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly practiceConsumer: PracticeUpdatedConsumer,
        private readonly lessonCatalogConsumer: LessonCatalogUpdatedConsumer,
        private readonly entitlementGrantedConsumer: CareerEntitlementGrantedConsumer,
        private readonly entitlementRevokedConsumer: CareerEntitlementRevokedConsumer,
        private readonly harnessPackConsumer: CareerHarnessPackPublishedConsumer,
        private readonly lessonRunnableConsumer: CareerLessonRunnablePublishedConsumer,
    ) {
        super()
    }

    /** Subscribes every career projection consumer on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.practiceConsumer)
        await this.runner.register(this.lessonCatalogConsumer)
        await this.runner.register(this.entitlementGrantedConsumer)
        await this.runner.register(this.entitlementRevokedConsumer)
        await this.runner.register(this.harnessPackConsumer)
        await this.runner.register(this.lessonRunnableConsumer)
    }
}
