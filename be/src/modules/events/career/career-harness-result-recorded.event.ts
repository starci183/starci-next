import { defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import {
    optionalPayloadRecord,
    optionalPayloadString,
    requirePayloadBoolean,
    requirePayloadInstant,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/**
 * Payload emitted when the relay stores one result of /harness a paired device uploaded: a build stage e2e, a doctor probe or a
 * trial trap. It is practice, never proof.
 */
export interface HarnessResultRecordedPayload {
    /** Id of the learner the device belongs to. */
    readonly learnerId: string
    /** Which kind of result: `harness-stage`, `harness-doctor` or `harness-trial`. */
    readonly slot: string
    /** The relay task (`harness:build:<id>`, `harness:doctor`, `harness:trial`). */
    readonly taskId: string
    /** The stage, probe or trap the result is about. */
    readonly checkId: string
    /** The e2e id or the tool, or null when the upload named none. */
    readonly ref: string | null
    /** Whether it passed. */
    readonly passed: boolean
    /** The commit it ran on, or null. */
    readonly commit: string | null
    /** Why it did not pass, in the words of the CLI, or null. */
    readonly why: string | null
    /** What else the CLI reported, or null. */
    readonly detail: Readonly<Record<string, unknown>> | null
    /** When the relay stored it, as an ISO 8601 instant. */
    readonly at: string
}

/** Domain event published by career for every /harness result a paired device uploads. */
export const HarnessResultRecordedEvent: EventDefinition<HarnessResultRecordedPayload> =
    defineEvent<HarnessResultRecordedPayload>({
        topic: "career.harness-result-recorded",
        version: 1,
        parse: (raw: unknown): HarnessResultRecordedPayload => {
            const record = requirePayloadRecord(raw, "HarnessResultRecordedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                slot: requirePayloadString(record, "slot"),
                taskId: requirePayloadString(record, "taskId"),
                checkId: requirePayloadString(record, "checkId"),
                ref: optionalPayloadString(record, "ref", true),
                passed: requirePayloadBoolean(record, "passed"),
                commit: optionalPayloadString(record, "commit"),
                why: optionalPayloadString(record, "why", true),
                detail: optionalPayloadRecord(record, "detail"),
                at: requirePayloadInstant(record, "at"),
            }
        },
    })

/** Wire contract payload for `career.harness-result-recorded` v1. */
export interface HarnessResultRecordedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Kind of the result. */
    readonly slot: string
    /** Relay task. */
    readonly taskId: string
    /** Stage, probe or trap. */
    readonly checkId: string
    /** E2e id or tool; absent when none. */
    readonly ref?: string
    /** Whether it passed. */
    readonly passed: boolean
    /** Commit it ran on; absent when none. */
    readonly commit?: string
    /** Why it did not pass; absent when none. */
    readonly why?: string
    /** Serialized rest of the report; absent when none. */
    readonly detailJson?: string
    /** ISO 8601 instant the relay stored it. */
    readonly at: string
}

/** Typed contract class for `career.harness-result-recorded` v1. */
export class HarnessResultRecordedContractEvent {
    /** Canonical event name listed in `be/contracts/career/events.json`. */
    static readonly eventName = "career.harness-result-recorded"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated harness result payload. */
        readonly payload: HarnessResultRecordedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: HarnessResultRecordedWirePayload): HarnessResultRecordedContractEvent {
        return new HarnessResultRecordedContractEvent(payload)
    }
}
