import { HarnessResultRecordedEvent, type HarnessResultRecordedPayload } from "@modules/events/career"
import type { EventParser } from "@modules/platform/event-bus"

/** Event class binding `career.harness-result-recorded` to its bus definition. */
export class HarnessResultRecordedMessage {
    static readonly eventName = "career.harness-result-recorded"
    static readonly definition: EventParser<HarnessResultRecordedPayload> = HarnessResultRecordedEvent
}
