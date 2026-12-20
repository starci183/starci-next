import { BUS_ERROR_CODES, BusError, defineEvent, type EventDefinition } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"
import {
    optionalPayloadString,
    requirePayloadRecord,
    requirePayloadString,
} from "@modules/events/shared"

/** Notification kinds emitted by the career context. */
export type CareerNotificationKind =
    | "experience.verified"
    | "experience.returned"
    | "project.milestone-proved"
    | "project.deployed"

/** Payload emitted by career when a learner should be notified of a review decision. */
export interface CareerNotificationRequestedPayload {
    /** Id of the learner to notify. */
    readonly learnerId: string
    /** Which career event the notification reports, one of the four kinds the parser accepts. */
    readonly kind: CareerNotificationKind
    /** Values that fill the notification template, each a string or a finite number. */
    readonly params: Readonly<Record<string, string | number>>
    /** Where the notification points the learner, or null when it links nowhere. */
    readonly link: string | null
}

const parseKind = (raw: unknown): CareerNotificationKind => {
    switch (raw) {
        case "experience.verified":
        case "experience.returned":
        case "project.milestone-proved":
        case "project.deployed":
            return raw
        default:
            throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "kind" } })
    }
}

const parseParams = (raw: unknown): Readonly<Record<string, string | number>> => {
    if (!isRecord(raw)) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: "params" } })
    }
    const out: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(raw)) {
        if (typeof value !== "string" && (typeof value !== "number" || !Number.isFinite(value))) {
            throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: `params.${key}` } })
        }
        out[key] = value
    }
    return out
}

/** Domain event published by career requesting a learner notification in the learning context. */
export const CareerNotificationRequestedEvent: EventDefinition<CareerNotificationRequestedPayload> =
    defineEvent<CareerNotificationRequestedPayload>({
        topic: "career.notification-requested",
        version: 1,
        parse: (raw: unknown): CareerNotificationRequestedPayload => {
            const record = requirePayloadRecord(raw, "CareerNotificationRequestedPayload")
            return {
                learnerId: requirePayloadString(record, "learnerId"),
                kind: parseKind(record["kind"]),
                params: parseParams(record["params"]),
                link: optionalPayloadString(record, "link"),
            }
        },
    })

/** Wire contract payload for `notification.requested` v1. */
export interface CareerNotificationRequestedWirePayload {
    /** Learner identifier. */
    readonly learnerId: string
    /** Notification kind literal. */
    readonly kind: string
    /** Serialized template parameters. */
    readonly paramsJson: string
    /** Optional destination link. */
    readonly link?: string
}

/** Typed contract class for `notification.requested` v1. */
export class CareerNotificationRequestedContractEvent {
    /** Canonical event name listed in `be/contracts/career/events.json`. */
    static readonly eventName = "notification.requested"
    /** Schema version of the event payload. */
    static readonly version = 1

    constructor(
        /** Validated notification request payload. */
        readonly payload: CareerNotificationRequestedWirePayload,
    ) {}

    /** Creates a typed event instance from a validated wire payload. */
    static create(payload: CareerNotificationRequestedWirePayload): CareerNotificationRequestedContractEvent {
        return new CareerNotificationRequestedContractEvent(payload)
    }
}
