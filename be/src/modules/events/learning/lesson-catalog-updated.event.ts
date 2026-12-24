import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import {
    optionalPayloadRecord,
    requirePayloadRecord,
    requirePayloadString,
    type EventPayloadRecord,
} from "@modules/events/shared"

/** Lifecycle status of a lesson catalog entry. */
export type LessonCatalogStatus = "published" | "superseded"

/** A list the lesson states in both locales. */
export interface LessonCatalogLocalized<TItem> {
    /** The Vietnamese items. */
    readonly vi: ReadonlyArray<TItem>
    /** The English items. */
    readonly en: ReadonlyArray<TItem>
}

/** One learning outcome of a lesson in one locale. */
export interface LessonCatalogOutcome {
    /** Id of the outcome, the one a learner's proved levels name. */
    readonly id: string
    /** The outcome as the lesson states it. */
    readonly text: string
}

/** One criterion of the lesson's AI-graded written activity, for a server-side grader only: it never reaches a browser. */
export interface LessonCatalogCriterion {
    /** Id of the criterion within its rubric. */
    readonly id: string
    /** What the written answer is graded on. */
    readonly criterion: string
    /** What a good answer shows. */
    readonly expectedEvidence: string
    /** The wrong idea the criterion catches. */
    readonly misconception: string
}

/** What another service needs to grade work against the lesson. */
export interface LessonCatalogGrading {
    /** The language the lesson is built in, or `agnostic`. */
    readonly implementation: string
    /** The learning outcomes. */
    readonly outcomes: LessonCatalogLocalized<LessonCatalogOutcome>
    /** The rubric of the first AI-graded activity the lesson requires; empty when it has none. */
    readonly rubric: LessonCatalogLocalized<LessonCatalogCriterion>
}

/** The grading facts of a lesson, or null when the event was written before they travelled: unknown, never "none". */
export type OptionalLessonCatalogGrading = LessonCatalogGrading | null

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
    /** What a grader needs of the lesson; absent or null in an event written before this field existed. */
    readonly grading?: OptionalLessonCatalogGrading
}

const invalid = (field: string): BusError => new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field } })

const parseItems = <TItem>(
    raw: unknown,
    field: string,
    item: (record: EventPayloadRecord) => TItem,
): ReadonlyArray<TItem> => {
    if (!Array.isArray(raw)) throw invalid(field)
    return raw.map((entry: unknown) => {
        if (!isRecord(entry)) throw invalid(field)
        return item(entry)
    })
}

const parseLocalized = <TItem>(
    record: EventPayloadRecord,
    key: string,
    item: (record: EventPayloadRecord) => TItem,
): LessonCatalogLocalized<TItem> => {
    const localized = optionalPayloadRecord(record, key)
    if (localized === null) throw invalid(key)
    return {
        vi: parseItems(localized["vi"], `${key}.vi`, item),
        en: parseItems(localized["en"], `${key}.en`, item),
    }
}

const parseText = (record: EventPayloadRecord, key: string): string => {
    const text = record[key]
    if (typeof text !== "string") throw invalid(key)
    return text
}

const parseGrading = (record: EventPayloadRecord): OptionalLessonCatalogGrading => {
    const grading = optionalPayloadRecord(record, "grading")
    if (grading === null) return null
    return {
        implementation: requirePayloadString(grading, "implementation"),
        outcomes: parseLocalized(grading, "outcomes", (outcome) => ({
            id: requirePayloadString(outcome, "id"),
            text: requirePayloadString(outcome, "text"),
        })),
        rubric: parseLocalized(grading, "rubric", (criterion) => ({
            id: requirePayloadString(criterion, "id"),
            criterion: requirePayloadString(criterion, "criterion"),
            expectedEvidence: parseText(criterion, "expectedEvidence"),
            misconception: parseText(criterion, "misconception"),
        })),
    }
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
                grading: parseGrading(record),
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
    /** Serialized grading facts; absent in an event written before they travelled. */
    readonly gradingJson?: string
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
