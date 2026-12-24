import { CareerProjectRunAcceptedEvent, type CareerProjectRunAcceptedPayload } from "@modules/events/career"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `career.project-run-accepted` to its bus definition. */
export class CareerProjectRunAcceptedMessage {
    static readonly eventName = "career.project-run-accepted"
    static readonly definition: EventParser<CareerProjectRunAcceptedPayload> = CareerProjectRunAcceptedEvent
}
