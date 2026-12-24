import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import {
    optionalPayloadRecord,
    optionalPayloadString,
    requirePayloadCount,
    requirePayloadRecord,
    requirePayloadString,
    type EventPayloadRecord,
} from "@modules/events/shared"

/** The states of an experience item other services may know: signed, or signed and taken back. */
export type ExperienceChangedState = "verified" | "revoked"

/** A text of an experience line in both locales. */
export interface ExperienceChangedText {
    /** The Vietnamese text. */
    readonly vi: string
    /** The English text. */
    readonly en: string
}

/** One kind of proof under a public line, without any reference. */
export interface ExperienceChangedEvidence {
    /** How it was proved. */
    readonly kind: string
    /** How many problems were accepted when the proof is a count, else null. */
    readonly count: number | null
}

/** What a public CV may show of a verified item its learner chose to show. */
export interface ExperienceChangedPublicLine {
    /** The signed line. */
    readonly line: ExperienceChangedText
    /** The part that granted it. */
    readonly part: string
    /** The public code of /verify/{code}. */
    readonly verificationCode: string
    /** When it was signed, as an ISO-8601 timestamp. */
    readonly signedAt: string
    /** The role the signer signed with; never a name. */
    readonly signerRole: string
    /** What the line is about in words; empty when the item names nothing. */
    readonly subject: ExperienceChangedText
    /** The kinds of proof. */
    readonly evidence: ReadonlyArray<ExperienceChangedEvidence>
}

/** The line of an item that is public now, or null: revoked, hidden by its learner, or no CV line at all. */
export type OptionalExperienceChangedPublicLine = ExperienceChangedPublicLine | null

/**
 * Payload emitted when a signed experience item changes: it was verified, shown, hidden or revoked. It is the whole public fact of
 * the item at `revision`, so a consumer keeps the highest revision. The text of an item leaves career only while it is public.
 */
export interface ExperienceChangedPayload {
    /** Id of the item. */
    readonly itemId: string
    /** Id of the learner the item belongs to. */
    readonly learnerId: string
    /** The revision of the item this fact describes; it grows with every change. */
    readonly revision: number
    /** Whether the item stands or was revoked. */
    readonly state: ExperienceChangedState
    /** The line a public CV may show, or null. */
    readonly publicLine: OptionalExperienceChangedPublicLine
}

const invalid = (field: string): BusError => new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field } })

const parseState = (raw: unknown): ExperienceChangedState => {
    if (raw === "verified" || raw === "revoked") return raw
    throw invalid("state")
}

const parseText = (record: EventPayloadRecord, key: string): ExperienceChangedText => {
    const text = optionalPayloadRecord(record, key)
    const vi = text === null ? null : optionalPayloadString(text, "vi", true)
    const en = text === null ? null : optionalPayloadString(text, "en", true)
    if (vi === null || en === null) throw invalid(key)
    return { vi, en }
}

const parseEvidence = (raw: unknown): ReadonlyArray<ExperienceChangedEvidence> => {
    if (!Array.isArray(raw)) throw invalid("evidence")
    return raw.map((entry: unknown) => {
        if (!isRecord(entry)) throw invalid("evidence")
        return {
            kind: requirePayloadString(entry, "kind"),
            count: entry["count"] === null ? null : requirePayloadCount(entry, "count"),
        }
    })
}

const parsePublicLine = (record: EventPayloadRecord): OptionalExperienceChangedPublicLine => {
    const line = optionalPayloadRecord(record, "publicLine")
    if (line === null) return null
    return {
        line: parseText(line, "line"),
        part: requirePayloadString(line, "part"),
        verificationCode: requirePayloadString(line, "verificationCode"),
        signedAt: requirePayloadString(line, "signedAt"),
        signerRole: requirePayloadString(line, "signerRole"),
        subject: parseText(line, "subject"),
        evidence: parseEvidence(line["evidence"]),
    }
}

/** Domain event published by career when a signed experience item is verified, shown, hidden or revoked. */
export const ExperienceChangedEvent: EventDefinition<ExperienceChangedPayload> = defineEvent<ExperienceChangedPayload>({
    topic: "career.experience-changed",
    version: 1,
    parse: (raw: unknown): ExperienceChangedPayload => {
        const record = requirePayloadRecord(raw, "ExperienceChangedPayload")
        const state = parseState(record["state"])
        const publicLine = parsePublicLine(record)
        if (state === "revoked" && publicLine !== null) throw invalid("publicLine")
        return {
            itemId: requirePayloadString(record, "itemId"),
            learnerId: requirePayloadString(record, "learnerId"),
            revision: requirePayloadCount(record, "revision"),
            state,
            publicLine,
        }
    },
})

/** Wire contract payload for `career.experience-changed` v1. */
export interface ExperienceChangedWirePayload {
    /** Item identifier. */
    readonly itemId: string
    /** Learner identifier. */
    readonly learnerId: string
    /** Revision of the item. */
    readonly revision: number
    /** Item state: `verified` or `revoked`. */
    readonly state: string
    /** Serialized public line; absent when the item shows nothing. */
    readonly publicLineJson?: string
}

/** Typed contract class for `career.experience-changed` v1. */
export class ExperienceChangedContractEvent {
    /** Canonical event name listed in `be/contracts/career/events.json`. */
    static readonly eventName = "career.experience-changed"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated experience change payload. */
        readonly payload: ExperienceChangedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: ExperienceChangedWirePayload): ExperienceChangedContractEvent {
        return new ExperienceChangedContractEvent(payload)
    }
}
