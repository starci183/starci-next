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
    /** Title of the pattern in Vietnamese. */
    readonly titleVi: string
    /** Title of the pattern in English. */
    readonly titleEn: string
    /** How many problems the pattern contains. */
    readonly problemCount: number
    /** Number of the learner's accepted submissions within this pattern. */
    readonly acceptedCount: number
    /** Number of problems in this pattern the learner has viewed. */
    readonly viewedCount: number
    /** Language the pattern's problems are written in, or null when none is set. */
    readonly language: string | null
}

/** Payload emitted when a learner's practice summary changes in the learning context. */
export interface PracticeUpdatedPayload {
    /** Id of the learner whose practice summary changed. */
    readonly learnerId: string
    /** Total number of problems the learner has solved across all patterns. */
    readonly solvedCount: number
    /** Total number of the learner's accepted submissions across all patterns. */
    readonly acceptedSubmissions: number
    /** Per-pattern summaries keyed by pattern id. */
    readonly patterns: Readonly<Record<string, PracticePatternSummary>>
    /** When the learner last submitted a solution, as an ISO-8601 timestamp, or null when they have not submitted. */
    readonly lastSubmissionAt: string | null
    /** When this summary was last recomputed, as an ISO-8601 timestamp. */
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

/** Wire contract payload for `practice.updated` v1. */
export interface PracticeUpdatedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Total solved problems count. */
    readonly solvedCount: number
    /** Total accepted submissions count. */
    readonly acceptedSubmissions: number
    /** Serialized per-pattern summaries map. */
    readonly patternsJson: string
    /** Optional ISO-8601 timestamp of last submission. */
    readonly lastSubmissionAt?: string
    /** ISO-8601 update timestamp. */
    readonly updatedAt: string
}

/** Typed contract class for `practice.updated` v1. */
export class PracticeUpdatedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "practice.updated"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated practice update payload. */
        readonly payload: PracticeUpdatedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: PracticeUpdatedWirePayload): PracticeUpdatedContractEvent {
        return new PracticeUpdatedContractEvent(payload)
    }
}
