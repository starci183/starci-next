import { LessonRunnablePublishedEvent, type LessonRunnablePublishedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.lesson-runnable-published` to its bus definition, for the career projection. */
export class CareerLessonRunnablePublishedMessage {
    static readonly eventName = "learning.lesson-runnable-published"
    static readonly definition: EventParser<LessonRunnablePublishedPayload> = LessonRunnablePublishedEvent
}
