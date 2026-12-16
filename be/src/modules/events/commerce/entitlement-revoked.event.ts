import { defineEvent } from "@modules/integrations/bus"
import { isRecord } from "@modules/platform/primitives"

/** Payload emitted when a learner's premium entitlement is revoked or expires. */
export interface EntitlementRevokedPayload {
    readonly learnerId: string
    readonly entitlementId: string
    readonly revokedAt: string
    readonly reason: string | null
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
    if (typeof value !== "string") {
        throw new TypeError(`Invalid ${key}: expected string or null`)
    }
    return value
}

/** Domain event published by commerce when a learner entitlement is revoked. */
export const EntitlementRevokedEvent = defineEvent<EntitlementRevokedPayload>({
    topic: "commerce.entitlement-revoked",
    version: 1,
    parse: (raw: unknown): EntitlementRevokedPayload => {
        if (!isRecord(raw)) throw new TypeError("EntitlementRevokedPayload must be an object")
        return {
            learnerId: requireString(raw, "learnerId"),
            entitlementId: requireString(raw, "entitlementId"),
            revokedAt: requireString(raw, "revokedAt"),
            reason: nullableString(raw, "reason"),
        }
    },
})
