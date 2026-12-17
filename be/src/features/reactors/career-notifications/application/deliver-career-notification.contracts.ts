import { CareerNotificationRequestedEvent, type CareerNotificationRequestedPayload } from "@modules/events/career"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `career.notification-requested` to its bus definition. */
export class CareerNotificationRequestedMessage {
    static readonly eventName = "career.notification-requested"
    static readonly definition: EventParser<CareerNotificationRequestedPayload> = CareerNotificationRequestedEvent
}
