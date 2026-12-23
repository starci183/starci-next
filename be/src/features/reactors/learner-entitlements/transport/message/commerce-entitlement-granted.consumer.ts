import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { EntitlementGrantedPayload } from "@modules/events/commerce"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeEntitlementGrantCommand } from "../../application/recompute-entitlement-grant.command"
import { EntitlementGrantedMessage } from "../../application/recompute-entitlement-grant.contracts"

@Injectable()
/** Consumes `commerce.entitlement-granted` and dispatches `RecomputeEntitlementGrantCommand`. */
export class EntitlementGrantedConsumer implements EventConsumer<EntitlementGrantedPayload> {
    readonly name = "reactor-learner-entitlements-granted"
    readonly event: EventClass<EntitlementGrantedPayload> = EntitlementGrantedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the entitlement grant recompute command once per event id. */
    async handle(delivery: EventDelivery<EntitlementGrantedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeEntitlementGrantCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
