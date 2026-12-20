import { HarnessPackPublishedEvent, type HarnessPackPublishedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.harness-pack-published` to its bus definition, for the career projection. */
export class CareerHarnessPackPublishedMessage {
    static readonly eventName = "learning.harness-pack-published"
    static readonly definition: EventParser<HarnessPackPublishedPayload> = HarnessPackPublishedEvent
}
