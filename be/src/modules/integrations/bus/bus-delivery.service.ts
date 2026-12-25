import { Injectable } from "@nestjs/common"
import type { BusConsumerRegistry, InboxDeduplicator, MessageConsumer, MessageDelivery } from "@starci/bus"
import { InjectCorrelationRunner, type CorrelationRunner } from "@modules/platform/logging"
import type { EventConsumer, NullableLinkPayload, OptionalLinkPayload } from "@modules/platform/event-bus"
import { InjectBusConsumerRegistry, InjectInboxDeduplicator } from "./bus.decorators"

@Injectable()
/** Wraps bus consumers with schema parsing, transactional inbox deduplication, and ack/nack handling. */
export class BusDeliveryService {
    constructor(
        @InjectInboxDeduplicator() private readonly inbox: InboxDeduplicator,
        @InjectBusConsumerRegistry() private readonly registry: BusConsumerRegistry,
        @InjectCorrelationRunner() private readonly correlation: CorrelationRunner,
    ) {}

    /** Subscribes a typed consumer on the bus with once-only inbox deduplication and ack/nack handling. */
    async register<TPayload extends object>(registration: EventConsumer<TPayload>): Promise<void> {
        await this.registerConsumer(registration, (payload) => payload)
    }

    /** Subscribes a consumer whose payload normalizes a nullable `link` field to `string | undefined`. */
    async registerWithOptionalLink<TPayload extends NullableLinkPayload>(
        registration: EventConsumer<TPayload, OptionalLinkPayload<TPayload>>,
    ): Promise<void> {
        await this.registerConsumer(registration, (payload) => ({ ...payload, link: payload.link ?? undefined }))
    }

    private async registerConsumer<TPayload extends object, TDelivered extends object>(
        registration: EventConsumer<TPayload, TDelivered>,
        mapPayload: (payload: TPayload) => TDelivered,
    ): Promise<void> {
        const consumer: MessageConsumer<TPayload> = {
            name: registration.name,
            topic: registration.event.definition.topic,
            // The publisher's correlation id stands on every line the handling writes.
            handle: (delivery: MessageDelivery<TPayload>): Promise<void> =>
                this.correlation.run(delivery.envelope.correlationId, async () => {
                    try {
                        const payload = mapPayload(registration.event.definition.parse(delivery.envelope.payload))
                        await this.inbox.runOnce(undefined, registration.name, delivery.envelope.id, () =>
                            registration.handle({ eventId: delivery.envelope.id, event: { payload } }),
                        )
                        await delivery.ack()
                    } catch (cause) {
                        await delivery.nack(true)
                        throw cause
                    }
                }),
        }
        await this.registry.register(consumer)
    }
}
