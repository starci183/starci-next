import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { EntitlementRevokedPayload } from "@modules/events/commerce"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery } from "@modules/platform/event-bus"
import { RecomputeEntitlementRevokeCommand } from "../../application/recompute-entitlement-revoke.command"
import { EntitlementRevokedMessage } from "../../application/recompute-entitlement-revoke.contracts"

@Injectable()
/** Consumes `commerce.entitlement-revoked` and dispatches `RecomputeEntitlementRevokeCommand`. */
export class EntitlementRevokedConsumer implements EventConsumer<EntitlementRevokedPayload> {
    readonly name = "reactor.learner-entitlements.revoked"
    readonly event: EventClass<EntitlementRevokedPayload> = EntitlementRevokedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the entitlement revoke recompute command once per event id. */
    async handle(delivery: EventDelivery<EntitlementRevokedPayload>): Promise<void> {
        await this.commandBus.execute(
            new RecomputeEntitlementRevokeCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
