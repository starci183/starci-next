import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadString,
    requirePayloadBoolean,
    requirePayloadInstant,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Payload emitted when the relay stores the result of one lesson scenario, challenge or bug test a paired device ran. */
export interface LessonRunRecordedPayload {
    /** Id of the learner the device belongs to. */
    readonly learnerId: string
    /** The lesson that was run. */
    readonly lessonId: string
    /** The check that ran: a scenario, a hidden challenge scenario or a bug test. */
    readonly scenarioId: string
    /** The slot of the check (`challenge` for a challenge tier), or null. */
    readonly slot: string | null
    /** Whether it passed. */
    readonly passed: boolean
    /** When the relay stored it, as an ISO 8601 instant. */
    readonly at: string
}

/** Domain event published by career for every lesson run result a paired device uploads. */
export const LessonRunRecordedEvent: EventDefinition<LessonRunRecordedPayload> = defineEvent<LessonRunRecordedPayload>({
    topic: "career.lesson-run-recorded",
    version: 1,
    parse: (raw: unknown): LessonRunRecordedPayload => {
        const record = requirePayloadRecord(raw, "LessonRunRecordedPayload")
        return {
            learnerId: requirePayloadString(record, "learnerId"),
            lessonId: requirePayloadString(record, "lessonId"),
            scenarioId: requirePayloadString(record, "scenarioId"),
            slot: optionalPayloadString(record, "slot"),
            passed: requirePayloadBoolean(record, "passed"),
            at: requirePayloadInstant(record, "at"),
        }
    },
})

/** Wire contract payload for `career.lesson-run-recorded` v1. */
export interface LessonRunRecordedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Lesson identifier. */
    readonly lessonId: string
    /** Scenario, challenge scenario or bug test. */
    readonly scenarioId: string
    /** Slot of the check; absent when none. */
    readonly slot?: string
    /** Whether it passed. */
    readonly passed: boolean
    /** ISO 8601 instant the relay stored it. */
    readonly at: string
}

/** Typed contract class for `career.lesson-run-recorded` v1. */
export class LessonRunRecordedContractEvent {
    /** Canonical event name listed in `be/contracts/career/events.json`. */
    static readonly eventName = "career.lesson-run-recorded"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated lesson run payload. */
        readonly payload: LessonRunRecordedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: LessonRunRecordedWirePayload): LessonRunRecordedContractEvent {
        return new LessonRunRecordedContractEvent(payload)
    }
}
