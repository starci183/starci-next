import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import { requirePayloadRecord, requirePayloadString } from "@modules/events/shared"

/** Lifecycle status of a lesson catalog entry. */
export type LessonCatalogStatus = "published" | "superseded"

/** Payload emitted when a lesson's catalog metadata is imported or updated. */
export interface LessonCatalogUpdatedPayload {
    readonly lessonId: string
    readonly version: string
    readonly topic: string
    readonly category: string
    readonly difficulty: string
    readonly titles: Readonly<Record<string, string>>
    readonly status: LessonCatalogStatus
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
