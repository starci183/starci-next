import { Injectable } from "@nestjs/common"
import {
    EntitlementGrantedEvent,
    type EntitlementGrantedPayload,
} from "@modules/events/commerce"
import {
    InboxDeduplicator,
    type MessageConsumer,
    type MessageDelivery,
} from "@modules/integrations/bus"
import { LearnerEntitlementsProjection } from "@modules/projections/learner-entitlements"

@Injectable()
/** Consumes `commerce.entitlement-granted` and updates `LearnerEntitlementsProjection` idempotently. */
export class EntitlementGrantedConsumer implements MessageConsumer<EntitlementGrantedPayload> {
    readonly name = "reactor.learner-entitlements.granted"
    readonly topic: string = EntitlementGrantedEvent.topic

    constructor(
        private readonly inbox: InboxDeduplicator,
        private readonly projection: LearnerEntitlementsProjection,
    ) {}

    /** Applies the granted entitlement once per event id and acknowledges the delivery. */
    async handle(delivery: MessageDelivery<EntitlementGrantedPayload>): Promise<void> {
        try {
            const payload = EntitlementGrantedEvent.parse(delivery.envelope.payload)
            await this.inbox.runOnce(undefined, this.name, delivery.envelope.id, () =>
                this.projection.recomputeGrant({
                    learnerId: payload.learnerId,
                    endsAt: payload.endsAt,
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
