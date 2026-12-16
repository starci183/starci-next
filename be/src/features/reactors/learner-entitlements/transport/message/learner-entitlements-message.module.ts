import { Module, type OnModuleInit } from "@nestjs/common"
import { BusDeliveryService, InjectBusDeliveryRunner } from "@modules/integrations/bus"
import { LearnerEntitlementsModule } from "../../learner-entitlements.module"
import { EntitlementGrantedConsumer } from "./commerce-entitlement-granted.consumer"
import { EntitlementRevokedConsumer } from "./commerce-entitlement-revoked.consumer"
import { ConfigurableModuleClass } from "./learner-entitlements-message.module-definition"

@Module({
    imports: [LearnerEntitlementsModule.register({})],
    providers: [EntitlementGrantedConsumer, EntitlementRevokedConsumer],
})
/** Message transport module registering both learner entitlement reactor consumers. */
export class LearnerEntitlementsMessageModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        @InjectBusDeliveryRunner() private readonly runner: BusDeliveryService,
        private readonly grantedConsumer: EntitlementGrantedConsumer,
        private readonly revokedConsumer: EntitlementRevokedConsumer,
    ) {
        super()
    }

    /** Subscribes both entitlement consumers on module startup. */
    async onModuleInit(): Promise<void> {
        await this.runner.register(this.grantedConsumer)
        await this.runner.register(this.revokedConsumer)
    }
}
