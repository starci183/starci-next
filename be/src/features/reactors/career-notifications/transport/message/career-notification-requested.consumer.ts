import { Injectable } from "@nestjs/common"
import type { CommandBus } from "@nestjs/cqrs"
import type { CareerNotificationRequestedPayload } from "@modules/events/career"
import { InjectCommandBus } from "@modules/platform/cqrs"
import type { EventClass, EventConsumer, EventDelivery, OptionalLinkPayload } from "@modules/platform/event-bus"
import { DeliverCareerNotificationCommand } from "../../application/deliver-career-notification.command"
import { CareerNotificationRequestedMessage } from "../../application/deliver-career-notification.contracts"

@Injectable()
/** Consumes `career.notification-requested` in `learning-worker` and dispatches `DeliverCareerNotificationCommand`. */
export class CareerNotificationRequestedConsumer
    implements
        EventConsumer<CareerNotificationRequestedPayload, OptionalLinkPayload<CareerNotificationRequestedPayload>>
{
    readonly name = "reactor.career-notifications.requested"
    readonly event: EventClass<CareerNotificationRequestedPayload> = CareerNotificationRequestedMessage

    constructor(@InjectCommandBus() private readonly commandBus: CommandBus) {}

    /** Dispatches the notification delivery command once per event id. */
    async handle(delivery: EventDelivery<OptionalLinkPayload<CareerNotificationRequestedPayload>>): Promise<void> {
        await this.commandBus.execute(
            new DeliverCareerNotificationCommand({
                request: { payload: delivery.event.payload, eventId: delivery.eventId },
            }),
        )
    }
}
