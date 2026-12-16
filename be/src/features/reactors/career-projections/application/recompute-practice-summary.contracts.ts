import { PracticeUpdatedEvent, type PracticeUpdatedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.practice-updated` to its bus definition. */
export class PracticeUpdatedMessage {
    static readonly eventName = "learning.practice-updated"
    static readonly definition: EventParser<PracticeUpdatedPayload> = PracticeUpdatedEvent
}
