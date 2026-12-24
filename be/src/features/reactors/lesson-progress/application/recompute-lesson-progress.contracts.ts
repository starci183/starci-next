import { LessonProgressChangedEvent, type LessonProgressChangedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.lesson-progress-changed` to its bus definition. */
export class LessonProgressChangedMessage {
    static readonly eventName = "learning.lesson-progress-changed"
    static readonly definition: EventParser<LessonProgressChangedPayload> = LessonProgressChangedEvent
}
