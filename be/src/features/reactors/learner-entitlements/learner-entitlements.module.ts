import { Module, type OnModuleInit } from "@nestjs/common"
import { BusConsumerRegistry } from "@modules/integrations/bus"
import { EntitlementGrantedConsumer } from "./entitlement-granted.consumer"
import { EntitlementRevokedConsumer } from "./entitlement-revoked.consumer"
import { ConfigurableModuleClass } from "./learner-entitlements.module-definition"

@Module({
    providers: [EntitlementGrantedConsumer, EntitlementRevokedConsumer],
})
/** Registers the entitlement projection reactor consumers with `BusConsumerRegistry`. */
export class LearnerEntitlementsReactorModule extends ConfigurableModuleClass implements OnModuleInit {
    constructor(
        private readonly registry: BusConsumerRegistry,
        private readonly grantedConsumer: EntitlementGrantedConsumer,
        private readonly revokedConsumer: EntitlementRevokedConsumer,
    ) {
        super()
    }

    /** Subscribes both entitlement consumers on module startup. */
    async onModuleInit(): Promise<void> {
        await this.registry.register(this.grantedConsumer)
        await this.registry.register(this.revokedConsumer)
    }
}
