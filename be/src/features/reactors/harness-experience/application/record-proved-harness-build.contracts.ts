import { HarnessBuildProvedEvent, type HarnessBuildProvedPayload } from "@modules/events/learning"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `learning.harness-build-proved` to its bus definition. */
export class HarnessBuildProvedMessage {
    static readonly eventName = "learning.harness-build-proved"
    static readonly definition: EventParser<HarnessBuildProvedPayload> = HarnessBuildProvedEvent
}
