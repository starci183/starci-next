import { Injectable } from "@nestjs/common"
import {
    EntitlementRevokedEvent,
    type EntitlementRevokedPayload,
} from "@modules/events/commerce"
import {
    InboxDeduplicator,
    type MessageConsumer,
    type MessageDelivery,
} from "@modules/integrations/bus"
import { LearnerEntitlementsProjection } from "@modules/projections/learner-entitlements"

@Injectable()
/** Consumes `commerce.entitlement-revoked` and updates `LearnerEntitlementsProjection` idempotently. */
export class EntitlementRevokedConsumer implements MessageConsumer<EntitlementRevokedPayload> {
    readonly name = "reactor.learner-entitlements.revoked"
    readonly topic: string = EntitlementRevokedEvent.topic

    constructor(
        private readonly inbox: InboxDeduplicator,
        private readonly projection: LearnerEntitlementsProjection,
    ) {}

    /** Applies the revoked entitlement once per event id and acknowledges the delivery. */
    async handle(delivery: MessageDelivery<EntitlementRevokedPayload>): Promise<void> {
        try {
            const payload = EntitlementRevokedEvent.parse(delivery.envelope.payload)
            await this.inbox.runOnce(undefined, this.name, delivery.envelope.id, () =>
                this.projection.recomputeRevoke({
                    learnerId: payload.learnerId,
                    revokedAt: payload.revokedAt,
                    sourceEventId: delivery.envelope.id,
                }),
            )
            await delivery.ack()
        } catch (cause) {
            await delivery.nack(true)
            throw cause
        }
    }
}
