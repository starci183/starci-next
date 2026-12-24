import { BUS_ERROR_CODES, BusError } from "@modules/platform/event-bus"
import type { EventPayloadRecord } from "./payload-fields.policy"

/** Reads a required boolean field from an event payload record. */
export const requirePayloadBoolean = (record: EventPayloadRecord, key: string): boolean => {
    const value = record[key]
    if (typeof value !== "boolean") throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    return value
}

/** Reads a required instant from an event payload record and answers it as an ISO 8601 string in UTC. */
export const requirePayloadInstant = (record: EventPayloadRecord, key: string): string => {
    const value = record[key]
    const at = typeof value === "string" ? Date.parse(value) : Number.NaN
    if (Number.isNaN(at)) throw new BusError(BUS_ERROR_CODES.PayloadInvalid, { params: { field: key } })
    return new Date(at).toISOString()
}
