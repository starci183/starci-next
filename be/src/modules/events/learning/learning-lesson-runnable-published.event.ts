import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadContentRef,
    requirePayloadContentRef,
    requirePayloadRecord,
    requirePayloadString,
    type PayloadContentRef,
} from "@modules/events/shared"

/**
 * Payload emitted when learning publishes the live version of a lesson a learner's machine can run. It carries claim checks into
 * the app's object storage, never the bytes, so no lesson is too large for the bus.
 */
export interface LessonRunnablePublishedPayload {
    /** Id of the lesson. */
    readonly lessonId: string
    /** The content version (the commit) of the live lesson. */
    readonly version: string
    /** The stored Essentials definition (JSON) the relay runs: opener, invariants, scenarios, challenges and bug pack. */
    readonly essential: PayloadContentRef
    /** The stored tarball of the lesson's `source/`, or null when it ships none. */
    readonly source: PayloadContentRef | null
    /** The stored tarball of the lesson's bug pack (`bugs/source/`), or null when it ships none. */
    readonly bugs: PayloadContentRef | null
}

/** Domain event published by learning when a runnable lesson version becomes live (or is announced again unchanged). */
export const LessonRunnablePublishedEvent: EventDefinition<LessonRunnablePublishedPayload> =
    defineEvent<LessonRunnablePublishedPayload>({
        topic: "learning.lesson-runnable-published",
        version: 1,
        parse: (raw: unknown): LessonRunnablePublishedPayload => {
            const record = requirePayloadRecord(raw, "LessonRunnablePublishedPayload")
            return {
                lessonId: requirePayloadString(record, "lessonId"),
                version: requirePayloadString(record, "version"),
                essential: requirePayloadContentRef(record, "essential"),
                source: optionalPayloadContentRef(record, "source"),
                bugs: optionalPayloadContentRef(record, "bugs"),
            }
        },
    })

/** Wire contract payload for `learning.lesson-runnable-published` v1. */
export interface LessonRunnablePublishedWirePayload {
    /** Lesson identifier. */
    readonly lessonId: string
    /** Content version (the commit) of the live lesson. */
    readonly version: string
    /** Serialized claim check of the Essentials definition (`{ key, sha256, size }`). */
    readonly essentialJson: string
    /** Serialized claim check of the `source/` tarball; absent when the lesson ships none. */
    readonly sourceJson?: string
    /** Serialized claim check of the bug-pack tarball; absent when the lesson ships none. */
    readonly bugsJson?: string
}

/** Typed contract class for `learning.lesson-runnable-published` v1. */
export class LessonRunnablePublishedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "learning.lesson-runnable-published"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated runnable lesson payload. */
        readonly payload: LessonRunnablePublishedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: LessonRunnablePublishedWirePayload): LessonRunnablePublishedContractEvent {
        return new LessonRunnablePublishedContractEvent(payload)
    }
}
