import { defineEvent } from "@modules/integrations/bus"
import { isRecord } from "@modules/platform/primitives"

/** Notification kinds emitted by the career context. */
export type CareerNotificationKind =
    | "experience.verified"
    | "experience.returned"
    | "project.milestone-proved"
    | "project.deployed"

const CAREER_NOTIFICATION_KINDS: ReadonlySet<string> = new Set<CareerNotificationKind>([
    "experience.verified",
    "experience.returned",
    "project.milestone-proved",
    "project.deployed",
])

/** Payload emitted by career when a learner should be notified of a review decision. */
export interface CareerNotificationRequestedPayload {
    readonly learnerId: string
    readonly kind: CareerNotificationKind
    readonly params: Readonly<Record<string, string | number>>
    readonly link: string | null
}

const requireString = (record: Record<string, unknown>, key: string): string => {
    const value = record[key]
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected non-empty string`)
    }
    return value
}

const parseKind = (raw: unknown): CareerNotificationKind => {
    if (typeof raw !== "string" || !CAREER_NOTIFICATION_KINDS.has(raw)) {
        throw new TypeError("Invalid kind: expected experience.verified or experience.returned")
    }
    return raw as CareerNotificationKind
}

const parseParams = (raw: unknown): Readonly<Record<string, string | number>> => {
    if (!isRecord(raw)) throw new TypeError("Invalid params: expected record")
    const out: Record<string, string | number> = {}
    for (const [key, value] of Object.entries(raw)) {
        if (typeof value !== "string" && (typeof value !== "number" || !Number.isFinite(value))) {
            throw new TypeError(`Invalid params.${key}: expected string or finite number`)
        }
        out[key] = value
    }
    return out
}

const nullableString = (record: Record<string, unknown>, key: string): string | null => {
    const value = record[key]
    if (value === null || value === undefined) return null
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new TypeError(`Invalid ${key}: expected non-empty string or null`)
    }
    return value
}

/** Domain event published by career requesting a learner notification in the learning context. */
export const CareerNotificationRequestedEvent = defineEvent<CareerNotificationRequestedPayload>({
    topic: "career.notification-requested",
    version: 1,
    parse: (raw: unknown): CareerNotificationRequestedPayload => {
        if (!isRecord(raw)) throw new TypeError("CareerNotificationRequestedPayload must be an object")
        return {
            learnerId: requireString(raw, "learnerId"),
            kind: parseKind(raw["kind"]),
            params: parseParams(raw["params"]),
            link: nullableString(raw, "link"),
        }
    },
})
