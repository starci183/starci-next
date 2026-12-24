import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import { requirePayloadCount, requirePayloadRecord, requirePayloadString } from "@modules/events/shared"

/** One learning outcome a learner proved. */
export interface LessonProgressOutcome {
    /** Id of the outcome within the lesson. */
    readonly id: string
    /** The proved level, 1 or 2; it never goes down. */
    readonly proved: number
}

/**
 * Payload emitted when a learner proves outcomes of a lesson. It names proved outcomes only and may name some of them, and a level
 * never goes down, so a consumer keeps the highest level per outcome whatever the order of arrival.
 */
export interface LessonProgressChangedPayload {
    /** Id of the learner. */
    readonly learnerId: string
    /** Id of the lesson. */
    readonly lessonId: string
    /** The proved outcomes; never empty. */
    readonly outcomes: ReadonlyArray<LessonProgressOutcome>
}

const invalid = (field: string): BusError => new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field } })

const parseOutcomes = (raw: unknown): ReadonlyArray<LessonProgressOutcome> => {
    if (!Array.isArray(raw) || raw.length === 0) throw invalid("outcomes")
    return raw.map((entry: unknown) => {
        if (!isRecord(entry)) throw invalid("outcomes")
        return { id: requirePayloadString(entry, "id"), proved: requirePayloadCount(entry, "proved") }
    })
}

/** Domain event published by learning in the transaction that raises a proved level. */
export const LessonProgressChangedEvent: EventDefinition<LessonProgressChangedPayload> =
    defineEvent<LessonProgressChangedPayload>({
        topic: "learning.lesson-progress-changed",
        version: 1,
        parse: (raw: unknown): LessonProgressChangedPayload => {
            const record = requirePayloadRecord(raw, "LessonProgressChangedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                lessonId: requirePayloadString(record, "lessonId"),
                outcomes: parseOutcomes(record["outcomes"]),
            }
        },
    })

/** Wire contract payload for `learning.lesson-progress-changed` v1. */
export interface LessonProgressChangedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Lesson identifier. */
    readonly lessonId: string
    /** Serialized list of proved outcomes. */
    readonly outcomesJson: string
}

/** Typed contract class for `learning.lesson-progress-changed` v1. */
export class LessonProgressChangedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "learning.lesson-progress-changed"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated lesson progress payload. */
        readonly payload: LessonProgressChangedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: LessonProgressChangedWirePayload): LessonProgressChangedContractEvent {
        return new LessonProgressChangedContractEvent(payload)
    }
}
