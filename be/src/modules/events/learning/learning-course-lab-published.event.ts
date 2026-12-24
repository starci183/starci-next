import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadContentRef,
    optionalPayloadRecord,
    requirePayloadBoolean,
    requirePayloadContentRef,
    requirePayloadCount,
    requirePayloadRecord,
    requirePayloadString,
    type EventPayloadRecord,
    type PayloadContentRef,
} from "@modules/events/shared"

/** The claim checks of a live lab: each names a JSON document in the app's object storage. */
export interface CourseLabPublishedContent {
    /** The lab contract the relay signs manifests from: services, commands, chaos switches, visible tests and grading. */
    readonly contract: PayloadContentRef
    /** The files the learner starts from, as path and text. */
    readonly bugs: PayloadContentRef
    /** The files of the NestJS version, or null when the lab ships none. */
    readonly nestjs: PayloadContentRef | null
    /** The hidden grading files. Only the grading manifest of a submission may carry them; no address is ever signed for them. */
    readonly hidden: PayloadContentRef
}

/** A live lab's claim checks, or null when the lesson of the course has no lab any more. */
export type MaybeCourseLabPublishedContent = CourseLabPublishedContent | null

/** Payload emitted when the live lab of a lesson of a course changes: what the relay needs to run it, as claim checks. */
export interface CourseLabPublishedPayload {
    /** Id of the course. */
    readonly courseId: string
    /** Id of the lesson. */
    readonly lessonId: string
    /** Counts the announcements of this lab from 1; a consumer keeps the highest one, whatever the order they arrive in. */
    readonly revision: number
    /** True when the lab needs no Premium. */
    readonly isFree: boolean
    /** The lab, or null when it was withdrawn. */
    readonly lab: MaybeCourseLabPublishedContent
}

const contentOf = (record: EventPayloadRecord | null): MaybeCourseLabPublishedContent =>
    record === null
        ? null
        : {
              contract: requirePayloadContentRef(record, "contract"),
              bugs: requirePayloadContentRef(record, "bugs"),
              nestjs: optionalPayloadContentRef(record, "nestjs"),
              hidden: requirePayloadContentRef(record, "hidden"),
          }

/** Domain event published by learning when the live lab of a lesson of a course changes or is withdrawn. */
export const CourseLabPublishedEvent: EventDefinition<CourseLabPublishedPayload> =
    defineEvent<CourseLabPublishedPayload>({
        topic: "learning.course-lab-published",
        version: 1,
        parse: (raw: unknown): CourseLabPublishedPayload => {
            const record = requirePayloadRecord(raw, "CourseLabPublishedPayload")
            return {
                courseId: requirePayloadString(record, "courseId"),
                lessonId: requirePayloadString(record, "lessonId"),
                revision: requirePayloadCount(record, "revision"),
                isFree: requirePayloadBoolean(record, "isFree"),
                lab: contentOf(optionalPayloadRecord(record, "lab")),
            }
        },
    })

/** Wire contract payload for `learning.course-lab-published` v1. */
export interface CourseLabPublishedWirePayload {
    /** Course identifier. */
    readonly courseId: string
    /** Lesson identifier. */
    readonly lessonId: string
    /** The number of this announcement of the lab, from 1. */
    readonly revision: number
    /** Whether the lab needs no Premium. */
    readonly isFree: boolean
    /** Serialized claim checks of the lab (`{ contract, bugs, nestjs, hidden }`, each `{ key, sha256, size }`); absent when it was withdrawn. */
    readonly labJson?: string
}

/** Typed contract class for `learning.course-lab-published` v1. */
export class CourseLabPublishedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "learning.course-lab-published"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated course lab payload. */
        readonly payload: CourseLabPublishedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: CourseLabPublishedWirePayload): CourseLabPublishedContractEvent {
        return new CourseLabPublishedContractEvent(payload)
    }
}
