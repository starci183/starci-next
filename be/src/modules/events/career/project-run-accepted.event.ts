import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { requirePayloadRecord, requirePayloadString } from "@modules/events/shared"

/** Payload emitted by career when a run of a learner's own project was accepted and its results stored. */
export interface CareerProjectRunAcceptedPayload {
    /** Id of the learner who owns the project. */
    readonly learnerId: string
    /** Stable reference of the run (`ci:`, `probe:` or `relay:`); the same run always carries the same one. */
    readonly runRef: string
    /** When career accepted the run, as an ISO 8601 instant. */
    readonly acceptedAt: string
}

const parseAcceptedAt = (raw: string): string => {
    if (Number.isNaN(Date.parse(raw))) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "acceptedAt" } })
    }
    return raw
}

/** Domain event published by career once per accepted project run, so the learning context can count it for the streak. */
export const CareerProjectRunAcceptedEvent: EventDefinition<CareerProjectRunAcceptedPayload> =
    defineEvent<CareerProjectRunAcceptedPayload>({
        topic: "career.project-run-accepted",
        version: 1,
        parse: (raw: unknown): CareerProjectRunAcceptedPayload => {
            const record = requirePayloadRecord(raw, "CareerProjectRunAcceptedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                runRef: requirePayloadString(record, "runRef"),
                acceptedAt: parseAcceptedAt(requirePayloadString(record, "acceptedAt")),
            }
        },
    })

/** Wire contract payload for `project.run-accepted` v1. */
export interface CareerProjectRunAcceptedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Stable reference of the run. */
    readonly runRef: string
    /** ISO 8601 instant the run was accepted. */
    readonly acceptedAt: string
}

/** Typed contract class for `project.run-accepted` v1. */
export class CareerProjectRunAcceptedContractEvent {
    /** Canonical event name listed in `be/contracts/career/events.json`. */
    static readonly eventName = "project.run-accepted"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated accepted run payload. */
        readonly payload: CareerProjectRunAcceptedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: CareerProjectRunAcceptedWirePayload): CareerProjectRunAcceptedContractEvent {
        return new CareerProjectRunAcceptedContractEvent(payload)
    }
}
