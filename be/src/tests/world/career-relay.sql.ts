import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

/**
 * The relay rows as career-api stores them: its own schema. The unqualified names are the copies the core database keeps from
 * before the split, which no running service writes.
 */

/** How many practice events a device stored ($1 device). */
export const COUNT_RELAY_EVENTS: ReturnType<typeof sql> =
    sql`SELECT count(*)::int AS n FROM career.relay_events WHERE device_id = $1::uuid`

/** The presence and last activity of a device ($1 device). */
export const RELAY_DEVICE_PRESENCE: ReturnType<typeof sql> =
    sql`SELECT online_since IS NOT NULL AS online, last_seen_at IS NOT NULL AS seen
FROM career.relay_devices WHERE device_id = $1::uuid`

interface CountRow {
    readonly n: number
}

/** Counts persisted relay events for one device. */
export const countRelayEvents = async (manager: EntityManager | undefined, deviceId: string): Promise<number> => {
    const rows = await manager?.query<Array<CountRow>>(COUNT_RELAY_EVENTS, [deviceId])
    return rows?.[0]?.n ?? 0
}
