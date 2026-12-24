import { CourseLabPublishedEvent, type CourseLabPublishedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.course-lab-published` to its bus definition, for the career projection. */
export class CareerCourseLabPublishedMessage {
    static readonly eventName = "learning.course-lab-published"
    static readonly definition: EventParser<CourseLabPublishedPayload> = CourseLabPublishedEvent
}
