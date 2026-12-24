import { ExperienceChangedEvent, type ExperienceChangedPayload } from "@modules/events/career"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `career.experience-changed` to its bus definition. */
export class ExperienceChangedMessage {
    static readonly eventName = "career.experience-changed"
    static readonly definition: EventParser<ExperienceChangedPayload> = ExperienceChangedEvent
}
