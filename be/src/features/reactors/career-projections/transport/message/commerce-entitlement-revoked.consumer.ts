import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { EntitlementRevokedPayload } from "@modules/events/commerce"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeCareerEntitlementRevokeCommand } from "../../application/recompute-entitlement-revoke.command"
import { CareerEntitlementRevokedMessage } from "../../application/recompute-entitlement-revoke.contracts"

@Injectable()
/**
 * Consumes `commerce.entitlement-revoked` in `career-worker` and dispatches `RecomputeCareerEntitlementRevokeCommand`. Its durable
 * name is its own, so the career projection receives every event beside learning-worker's, never a share of the same consumer.
 */
export class CareerEntitlementRevokedConsumer implements EventConsumer<EntitlementRevokedPayload> {
    readonly name = "reactor.career-projections.entitlement-revoked"
    readonly event: EventClass<EntitlementRevokedPayload> = CareerEntitlementRevokedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the career entitlement revoke recompute command once per event id. */
    async handle(delivery: EventDelivery<EntitlementRevokedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeCareerEntitlementRevokeCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
