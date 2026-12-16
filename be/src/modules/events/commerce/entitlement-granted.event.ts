import { defineEvent } from "@modules/integrations/bus"
import { isRecord } from "@modules/platform/primitives"

/** Payload emitted when a learner is granted an active premium entitlement. */
export interface EntitlementGrantedPayload {
    readonly learnerId: string
    readonly entitlementId: string
    readonly term: string
    readonly startsAt: string
    readonly endsAt: string | null
}

const requireString = (record: Record<string, unknown>, key: string): string => {
    const value = record[key]
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected non-empty string`)
    }
    return value
}

const nullableString = (record: Record<string, unknown>, key: string): string | null => {
    const value = record[key]
    if (value === null || value === undefined) return null
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected string or null`)
    }
    return value
}

/** Domain event published by commerce when a learner entitlement is granted. */
export const EntitlementGrantedEvent = defineEvent<EntitlementGrantedPayload>({
    topic: "commerce.entitlement-granted",
    version: 1,
    parse: (raw: unknown): EntitlementGrantedPayload => {
        if (!isRecord(raw)) throw new TypeError("EntitlementGrantedPayload must be an object")
        return {
            learnerId: requireString(raw, "learnerId"),
            entitlementId: requireString(raw, "entitlementId"),
            term: requireString(raw, "term"),
            startsAt: requireString(raw, "startsAt"),
            endsAt: nullableString(raw, "endsAt"),
        }
    },
})
