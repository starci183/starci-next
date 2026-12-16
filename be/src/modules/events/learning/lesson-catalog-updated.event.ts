import { defineEvent } from "@modules/integrations/bus"
import { isRecord } from "@modules/platform/primitives"

/** Lifecycle status of a lesson catalog entry. */
export type LessonCatalogStatus = "published" | "superseded"

const LESSON_CATALOG_STATUSES: ReadonlySet<string> = new Set<LessonCatalogStatus>(["published", "superseded"])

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

const requireString = (record: Record<string, unknown>, key: string): string => {
    const value = record[key]
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected non-empty string`)
    }
    return value
}

const parseTitles = (raw: unknown): Readonly<Record<string, string>> => {
    if (!isRecord(raw)) throw new TypeError("Invalid titles: expected object")
    const out: Record<string, string> = {}
    for (const [locale, title] of Object.entries(raw)) {
        if (typeof title !== "string" || title.trim().length === 0) {
            throw new TypeError(`Invalid titles.${locale}: expected non-empty string`)
        }
        out[locale] = title
    }
    return out
}

const parseStatus = (raw: unknown): LessonCatalogStatus => {
    if (typeof raw !== "string" || !LESSON_CATALOG_STATUSES.has(raw)) {
        throw new TypeError("Invalid status: expected published or superseded")
    }
    return raw as LessonCatalogStatus
}

/** Domain event published by learning when lesson catalog metadata changes. */
export const LessonCatalogUpdatedEvent = defineEvent<LessonCatalogUpdatedPayload>({
    topic: "learning.lesson-catalog-updated",
    version: 1,
    parse: (raw: unknown): LessonCatalogUpdatedPayload => {
        if (!isRecord(raw)) throw new TypeError("LessonCatalogUpdatedPayload must be an object")
        return {
            lessonId: requireString(raw, "lessonId"),
            version: requireString(raw, "version"),
            topic: requireString(raw, "topic"),
            category: requireString(raw, "category"),
            difficulty: requireString(raw, "difficulty"),
            titles: parseTitles(raw["titles"]),
            status: parseStatus(raw["status"]),
            updatedAt: requireString(raw, "updatedAt"),
        }
    },
})
