import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { EntitlementGrantedPayload } from "@modules/events/commerce"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeCareerEntitlementGrantCommand } from "../../application/recompute-entitlement-grant.command"
import { CareerEntitlementGrantedMessage } from "../../application/recompute-entitlement-grant.contracts"

@Injectable()
/**
 * Consumes `commerce.entitlement-granted` in `career-worker` and dispatches `RecomputeCareerEntitlementGrantCommand`. Its durable
 * name is its own, so the career projection receives every event beside learning-worker's, never a share of the same consumer.
 */
export class CareerEntitlementGrantedConsumer implements EventConsumer<EntitlementGrantedPayload> {
    readonly name = "reactor-career-projections-entitlement-granted"
    readonly event: EventClass<EntitlementGrantedPayload> = CareerEntitlementGrantedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the career entitlement grant recompute command once per event id. */
    async handle(delivery: EventDelivery<EntitlementGrantedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeCareerEntitlementGrantCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
