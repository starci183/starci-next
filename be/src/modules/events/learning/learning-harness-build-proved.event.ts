import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import {
    requirePayloadCount,
    requirePayloadInstant,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** One CI run GitHub attested that a proved build rests on. */
export interface HarnessBuildProvedRun {
    /** The CI run and its attempt. */
    readonly ref: string
    /** When its proof was recorded, as an ISO 8601 instant. */
    readonly at: string
}

/** One stage of a proved build. */
export interface HarnessBuildProvedStage {
    /** What the stage is, in Vietnamese as graded. */
    readonly criterion: string
    /** The level reached, 0 to 2. */
    readonly level: number
    /** Which e2e tests show it. */
    readonly evidenceQuote: string
}

/** The words of the CV line of a proved build, per locale. */
export interface HarnessBuildProvedSlots {
    /** Vietnamese slot values. */
    readonly vi: Readonly<Record<string, string>>
    /** English slot values. */
    readonly en: Readonly<Record<string, string>>
}

/** Payload emitted when every e2e of every stage of a harness build has passed in a CI run GitHub attested. */
export interface HarnessBuildProvedPayload {
    /** Id of the learner who proved it. */
    readonly learnerId: string
    /** The build that is proved. */
    readonly buildId: string
    /** The attested CI runs; at least one. */
    readonly runs: ReadonlyArray<HarnessBuildProvedRun>
    /** The words of the CV line, taken from the build and the proof only. */
    readonly slotValues: HarnessBuildProvedSlots
    /** The stages of the build, each proved; at least one. */
    readonly stages: ReadonlyArray<HarnessBuildProvedStage>
}

const invalid = (field: string): BusError => new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field } })

const listOf = <T>(raw: unknown, field: string, read: (item: Record<string, unknown>) => T): ReadonlyArray<T> => {
    if (!Array.isArray(raw) || raw.length === 0) throw invalid(field)
    return raw.map((item: unknown) => {
        if (!isRecord(item)) throw invalid(field)
        return read(item)
    })
}

const wordsOf = (raw: unknown, field: string): Readonly<Record<string, string>> => {
    if (!isRecord(raw)) throw invalid(field)
    return Object.fromEntries(Object.keys(raw).map((key) => [key, requirePayloadString(raw, key)]))
}

const slotsOf = (raw: unknown): HarnessBuildProvedSlots => {
    if (!isRecord(raw)) throw invalid("slotValues")
    return { vi: wordsOf(raw["vi"], "slotValues.vi"), en: wordsOf(raw["en"], "slotValues.en") }
}

/** Domain event published by learning when a learner's harness build is proved, or proved again by a newer run. */
export const HarnessBuildProvedEvent: EventDefinition<HarnessBuildProvedPayload> =
    defineEvent<HarnessBuildProvedPayload>({
        topic: "learning.harness-build-proved",
        version: 1,
        parse: (raw: unknown): HarnessBuildProvedPayload => {
            const record = requirePayloadRecord(raw, "HarnessBuildProvedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                buildId: requirePayloadString(record, "buildId"),
                runs: listOf(record["runs"], "runs", (run) => ({
                    ref: requirePayloadString(run, "ref"),
                    at: requirePayloadInstant(run, "at"),
                })),
                slotValues: slotsOf(record["slotValues"]),
                stages: listOf(record["stages"], "stages", (stage) => ({
                    criterion: requirePayloadString(stage, "criterion"),
                    level: requirePayloadCount(stage, "level"),
                    evidenceQuote: requirePayloadString(stage, "evidenceQuote"),
                })),
            }
        },
    })

/** Wire contract payload for `learning.harness-build-proved` v1. */
export interface HarnessBuildProvedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Build identifier. */
    readonly buildId: string
    /** Serialized attested runs (`[{ ref, at }]`). */
    readonly runsJson: string
    /** Serialized words of the CV line (`{ vi, en }`). */
    readonly slotValuesJson: string
    /** Serialized stages (`[{ criterion, level, evidenceQuote }]`). */
    readonly stagesJson: string
}

/** Typed contract class for `learning.harness-build-proved` v1. */
export class HarnessBuildProvedContractEvent {
    /** Canonical event name listed in `be/contracts/learning/events.json`. */
    static readonly eventName = "learning.harness-build-proved"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated proved build payload. */
        readonly payload: HarnessBuildProvedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: HarnessBuildProvedWirePayload): HarnessBuildProvedContractEvent {
        return new HarnessBuildProvedContractEvent(payload)
    }
}
