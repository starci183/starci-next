import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"
import { pause } from "./fenced-jobs.client"

/** Keeps every write of a notification waiting while the transaction lasts; reads go on. */
const HOLD_WRITES = sql`LOCK TABLE public.notifications IN EXCLUSIVE MODE`

/** A transaction sees one picture of the sessions; this lets the next look see them as they are now. */
const LOOK_AGAIN = sql`SELECT pg_stat_clear_snapshot()`

const CANCEL_WAITING_WRITE = sql`SELECT count(*) FILTER (WHERE pg_cancel_backend(pid))::int AS cancelled
FROM pg_stat_activity
WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%INSERT INTO %notifications%'`

/** How often the waiting write is looked for, a tenth of a second apart. */
const LOOKS = 100

/** What the cancel statement answers. */
interface Cancelled {
    readonly cancelled: number
}

/** Cancels the write that waits, as a statement timeout would; answers how many it cancelled. */
const cancelWaitingWrite = async (manager: EntityManager, left = LOOKS): Promise<number> => {
    await manager.query(LOOK_AGAIN)
    const [row] = await manager.query<Array<Cancelled>>(CANCEL_WAITING_WRITE)
    if ((row?.cancelled ?? 0) > 0 || left === 0) return row?.cancelled ?? 0
    await pause(100)
    return cancelWaitingWrite(manager, left - 1)
}

/** Runs the work and makes the database fail the notification write it tries; answers how many writes failed. */
export const failNotificationWriteOf = async (
    manager: EntityManager | undefined,
    work: () => Promise<unknown>,
): Promise<number> => {
    if (manager === undefined) return 0
    const held = await manager.transaction(async (holder) => {
        await holder.query(HOLD_WRITES)
        const round = Promise.allSettled([work()])
        return { cancelled: await cancelWaitingWrite(holder), round }
    })
    await held.round
    return held.cancelled
}
