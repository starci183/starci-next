import { Module, type OnModuleInit } from "@nestjs/common"
import { BusConsumerRegistry } from "@modules/integrations/bus"
import { EntitlementGrantedConsumer } from "./entitlement-granted.consumer"
import { EntitlementRevokedConsumer } from "./entitlement-revoked.consumer"

@Module({
    providers: [EntitlementGrantedConsumer, EntitlementRevokedConsumer],
})
/** Registers the entitlement projection reactor consumers with `BusConsumerRegistry`. */
export class LearnerEntitlementsReactorModule implements OnModuleInit {
    constructor(
        private readonly registry: BusConsumerRegistry,
        private readonly grantedConsumer: EntitlementGrantedConsumer,
        private readonly revokedConsumer: EntitlementRevokedConsumer,
    ) {}

    /** Subscribes both entitlement consumers on module startup. */
    async onModuleInit(): Promise<void> {
        await this.registry.register(this.grantedConsumer)
        await this.registry.register(this.revokedConsumer)
    }
}
