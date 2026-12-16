import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import {
    optionalPayloadString,
    requirePayloadCount,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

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

const parsePatterns = (raw: unknown): Readonly<Record<string, PracticePatternSummary>> => {
    if (!isRecord(raw)) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "patterns" } })
    }
    const result: Record<string, PracticePatternSummary> = {}
    for (const [patternId, entry] of Object.entries(raw)) {
        if (!isRecord(entry)) {
            throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: `patterns.${patternId}` } })
        }
        result[patternId] = {
            titleVi: requirePayloadString(entry, "titleVi"),
            titleEn: requirePayloadString(entry, "titleEn"),
            problemCount: requirePayloadCount(entry, "problemCount"),
            acceptedCount: requirePayloadCount(entry, "acceptedCount"),
            viewedCount: requirePayloadCount(entry, "viewedCount"),
            language: optionalPayloadString(entry, "language"),
        }
    }
    return result
}

/** Domain event published by learning when a learner's practice summary changes. */
export const PracticeUpdatedEvent: EventDefinition<PracticeUpdatedPayload> =
    defineEvent<PracticeUpdatedPayload>({
        topic: "learning.practice-updated",
        version: 1,
        parse: (raw: unknown): PracticeUpdatedPayload => {
            const record = requirePayloadRecord(raw, "PracticeUpdatedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                solvedCount: requirePayloadCount(record, "solvedCount"),
                acceptedSubmissions: requirePayloadCount(record, "acceptedSubmissions"),
                patterns: parsePatterns(record["patterns"]),
                lastSubmissionAt: optionalPayloadString(record, "lastSubmissionAt"),
                updatedAt: requirePayloadString(record, "updatedAt"),
            }
        },
    })
