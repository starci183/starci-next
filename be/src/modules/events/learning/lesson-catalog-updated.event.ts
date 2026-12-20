import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import { requirePayloadRecord, requirePayloadString } from "@modules/events/shared"

/** Lifecycle status of a lesson catalog entry. */
export type LessonCatalogStatus = "published" | "superseded"

/** Payload emitted when a lesson's catalog metadata is imported or updated. */
export interface LessonCatalogUpdatedPayload {
    /** Id of the lesson whose catalog metadata changed. */
    readonly lessonId: string
    /** Revision string of the lesson content this metadata describes. */
    readonly version: string
    /** Topic slug the lesson is filed under in the catalog. */
    readonly topic: string
    /** Category slug the lesson is grouped under in the catalog. */
    readonly category: string
    /** Difficulty label of the lesson as the catalog records it. */
    readonly difficulty: string
    /** Lesson titles keyed by locale code; every value is a non-blank string. */
    readonly titles: Readonly<Record<string, string>>
    /** Lifecycle state: published while the lesson is live, superseded once a newer version replaces it. */
    readonly status: LessonCatalogStatus
    /** When the catalog metadata was last changed, as an ISO-8601 timestamp. */
    readonly updatedAt: string
}

const parseTitles = (raw: unknown): Readonly<Record<string, string>> => {
    if (!isRecord(raw)) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "titles" } })
    }
    const out: Record<string, string> = {}
    for (const [locale, title] of Object.entries(raw)) {
        if (typeof title !== "string" || title.trim().length === 0) {
            throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: `titles.${locale}` } })
        }
        out[locale] = title
    }
    return out
}

const parseStatus = (raw: unknown): LessonCatalogStatus => {
    if (raw === "published" || raw === "superseded") return raw
    throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "status" } })
}

/** Domain event published by learning when lesson catalog metadata changes. */
export const LessonCatalogUpdatedEvent: EventDefinition<LessonCatalogUpdatedPayload> =
    defineEvent<LessonCatalogUpdatedPayload>({
        topic: "learning.lesson-catalog-updated",
        version: 1,
        parse: (raw: unknown): LessonCatalogUpdatedPayload => {
            const record = requirePayloadRecord(raw, "LessonCatalogUpdatedPayload")
            return {
                lessonId: requirePayloadString(record, "lessonId"),
                version: requirePayloadString(record, "version"),
                topic: requirePayloadString(record, "topic"),
                category: requirePayloadString(record, "category"),
                difficulty: requirePayloadString(record, "difficulty"),
                titles: parseTitles(record["titles"]),
                status: parseStatus(record["status"]),
                updatedAt: requirePayloadString(record, "updatedAt"),
            }
        },
    })

/** Wire contract payload for `lesson.catalog.updated` v1. */
export interface LessonCatalogUpdatedWirePayload {
    /** Lesson identifier. */
    readonly lessonId: string
    /** Lesson revision string. */
    readonly version: string
    /** Topic slug. */
    readonly topic: string
    /** Category slug. */
    readonly category: string
    /** Difficulty label. */
    readonly difficulty: string
    /** Serialized localized titles map. */
    readonly titlesJson: string
    /** Lifecycle status string. */
    readonly status: string
    /** ISO-8601 update timestamp. */
    readonly updatedAt: string
}

/** Typed contract class for `lesson.catalog.updated` v1. */
export class LessonCatalogUpdatedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "lesson.catalog.updated"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated lesson catalog update payload. */
        readonly payload: LessonCatalogUpdatedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: LessonCatalogUpdatedWirePayload): LessonCatalogUpdatedContractEvent {
        return new LessonCatalogUpdatedContractEvent(payload)
    }
}
