import { defineEvent } from "@modules/integrations/bus"
import { isRecord } from "@modules/platform/primitives"

/** Per-pattern completion summary carried inside `PracticeUpdatedPayload`. */
export interface PracticePatternSummary {
    readonly titleVi: string
    readonly titleEn: string
    readonly problemCount: number
    readonly acceptedCount: number
    readonly viewedCount: number
    readonly language: string | null
}

/** Payload emitted when a learner's practice summary changes in the learning context. */
export interface PracticeUpdatedPayload {
    readonly learnerId: string
    readonly solvedCount: number
    readonly acceptedSubmissions: number
    readonly patterns: Readonly<Record<string, PracticePatternSummary>>
    readonly lastSubmissionAt: string | null
    readonly updatedAt: string
}

const requireString = (record: Record<string, unknown>, key: string): string => {
    const value = record[key]
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected non-empty string`)
    }
    return value
}

const requireCount = (record: Record<string, unknown>, key: string): number => {
    const value = record[key]
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new TypeError(`Invalid ${key}: expected non-negative integer`)
    }
    return value
}

const nullableString = (record: Record<string, unknown>, key: string): string | null => {
    const value = record[key]
    if (value === null || value === undefined) return null
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected non-empty string or null`)
    }
    return value
}

const parsePatterns = (raw: unknown): Readonly<Record<string, PracticePatternSummary>> => {
    if (!isRecord(raw)) throw new TypeError("Invalid patterns: expected object")
    const result: Record<string, PracticePatternSummary> = {}
    for (const [patternId, entry] of Object.entries(raw)) {
        if (!isRecord(entry)) throw new TypeError(`Invalid patterns.${patternId}: expected object`)
        result[patternId] = {
            titleVi: requireString(entry, "titleVi"),
            titleEn: requireString(entry, "titleEn"),
            problemCount: requireCount(entry, "problemCount"),
            acceptedCount: requireCount(entry, "acceptedCount"),
            viewedCount: requireCount(entry, "viewedCount"),
            language: nullableString(entry, "language"),
        }
    }
    return result
}

/** Domain event published by learning when a learner's practice summary changes. */
export const PracticeUpdatedEvent = defineEvent<PracticeUpdatedPayload>({
    topic: "learning.practice-updated",
    version: 1,
    parse: (raw: unknown): PracticeUpdatedPayload => {
        if (!isRecord(raw)) throw new TypeError("PracticeUpdatedPayload must be an object")
        return {
            learnerId: requireString(raw, "learnerId"),
            solvedCount: requireCount(raw, "solvedCount"),
            acceptedSubmissions: requireCount(raw, "acceptedSubmissions"),
            patterns: parsePatterns(raw["patterns"]),
            lastSubmissionAt: nullableString(raw, "lastSubmissionAt"),
            updatedAt: requireString(raw, "updatedAt"),
        }
    },
})
