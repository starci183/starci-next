import { BUS_ERROR_CODES, BusError } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"

/** Validated raw event payload object. */
export type EventPayloadRecord = Record<string, unknown>

/** Nullable record field parsed from an event payload. */
export type OptionalPayloadRecord = EventPayloadRecord | null

/** Nullable string field parsed from an event payload. */
export type OptionalPayloadString = string | null

/** Asserts that an unknown event payload is a plain record. */
export const requirePayloadRecord = (raw: unknown, name: string): EventPayloadRecord => {
    if (!isRecord(raw)) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { payload: name } })
    }
    return raw
}

/** Reads a required non-empty string field from an event payload record. */
export const requirePayloadString = (record: EventPayloadRecord, key: string): string => {
    const value = record[key]
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    }
    return value
}

/** Reads an optional string field from an event payload record, returning null when absent. */
export const optionalPayloadString = (
    record: EventPayloadRecord,
    key: string,
    allowEmpty: boolean = false,
): OptionalPayloadString => {
    const value = record[key]
    if (value === null || value === undefined) return null
    if (typeof value !== "string" || (!allowEmpty && value.trim().length === 0)) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    }
    return value
}

/** Reads a required non-negative integer field from an event payload record. */
export const requirePayloadCount = (record: EventPayloadRecord, key: string): number => {
    const value = record[key]
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    }
    return value
}

/** Reads a required true-or-false field from an event payload record. */
export const requirePayloadBoolean = (record: EventPayloadRecord, key: string): boolean => {
    const value = record[key]
    if (typeof value !== "boolean") {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    }
    return value
}

/** Reads an optional record field from an event payload record, returning null when absent. */
export const optionalPayloadRecord = (record: EventPayloadRecord, key: string): OptionalPayloadRecord => {
    const value = record[key]
    if (value === null || value === undefined) return null
    if (!isRecord(value)) {
        throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    }
    return value
}

/** The claim check of one content-addressed object an event names instead of carrying its bytes. */
export interface PayloadContentRef {
    /** The object key in the app's bucket, `sha256/<sha256>`. */
    readonly key: string
    /** The lowercase hex SHA-256 of the bytes. */
    readonly sha256: string
    /** The size of the bytes. */
    readonly size: number
}

/** A claim check, or null when the event names no object for that field. */
export type OptionalPayloadContentRef = PayloadContentRef | null

/** Reads an optional claim check (`{ key, sha256, size }`) from an event payload record, returning null when absent. */
export const optionalPayloadContentRef = (record: EventPayloadRecord, key: string): OptionalPayloadContentRef => {
    const ref = optionalPayloadRecord(record, key)
    if (ref === null) return null
    return {
        key: requirePayloadString(ref, "key"),
        sha256: requirePayloadString(ref, "sha256"),
        size: requirePayloadCount(ref, "size"),
    }
}

/** Reads a required claim check (`{ key, sha256, size }`) from an event payload record. */
export const requirePayloadContentRef = (record: EventPayloadRecord, key: string): PayloadContentRef => {
    const ref = optionalPayloadContentRef(record, key)
    if (ref === null) throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    return ref
}

/** Reads a required instant from an event payload record and answers it as an ISO 8601 string in UTC. */
export const requirePayloadInstant = (record: EventPayloadRecord, key: string): string => {
    const value = record[key]
    const at = typeof value === "string" ? Date.parse(value) : Number.NaN
    if (Number.isNaN(at)) throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    return new Date(at).toISOString()
}
