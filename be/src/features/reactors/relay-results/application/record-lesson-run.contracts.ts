import { LessonRunRecordedEvent, type LessonRunRecordedPayload } from "@modules/events/career"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `career.lesson-run-recorded` to its bus definition. */
export class LessonRunRecordedMessage {
    static readonly eventName = "career.lesson-run-recorded"
    static readonly definition: EventParser<LessonRunRecordedPayload> = LessonRunRecordedEvent
}
