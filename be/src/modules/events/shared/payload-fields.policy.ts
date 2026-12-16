import { BUS_ERROR_CODES, BusError } from "@modules/platform/event-bus"
import { isRecord } from "@modules/platform/primitives"

/** Validated raw event payload object. */
export type EventPayloadRecord = Record<string, unknown>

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
