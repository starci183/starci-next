import { Injectable } from "@nestjs/common"
import { NotificationService } from "@modules/domain/notification"
import {
    CareerNotificationRequestedEvent,
    type CareerNotificationRequestedPayload,
} from "@modules/events/career"
import {
    InboxDeduplicator,
    type MessageConsumer,
    type MessageDelivery,
} from "@modules/integrations/bus"

@Injectable()
/** Consumes `career.notification-requested` in `learning-worker` and delegates to `NotificationService`. */
export class CareerNotificationRequestedConsumer implements MessageConsumer<CareerNotificationRequestedPayload> {
    readonly name = "reactor.career-notifications.requested"
    readonly topic: string = CareerNotificationRequestedEvent.topic

    constructor(
        private readonly inbox: InboxDeduplicator,
        private readonly notifications: NotificationService,
    ) {}

    /** Delivers the learner notification once per event id and acknowledges the message. */
    async handle(delivery: MessageDelivery<CareerNotificationRequestedPayload>): Promise<void> {
        try {
            const payload = CareerNotificationRequestedEvent.parse(delivery.envelope.payload)
            await this.inbox.runOnce(undefined, this.name, delivery.envelope.id, () =>
                this.notifications.notify(
                    payload.learnerId,
                    payload.kind,
                    payload.params,
                    payload.link ?? undefined,
                ),
            )
            await delivery.ack()
        } catch (cause) {
            await delivery.nack(true)
            throw cause
        }
    }
}
