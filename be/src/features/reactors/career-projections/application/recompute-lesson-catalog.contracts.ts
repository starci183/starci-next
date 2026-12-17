import { LessonCatalogUpdatedEvent, type LessonCatalogUpdatedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.lesson-catalog-updated` to its bus definition. */
export class LessonCatalogUpdatedMessage {
    static readonly eventName = "learning.lesson-catalog-updated"
    static readonly definition: EventParser<LessonCatalogUpdatedPayload> = LessonCatalogUpdatedEvent
}
