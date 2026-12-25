import type { EntityManager } from "typeorm"
import { sql } from "@modules/platform/database"

const OUTBOX_ROWS_OF = sql`SELECT published_at FROM public.message_outbox WHERE aggregate_id = $1`

const FAILING_STATEMENT = sql`SELECT 1 / 0`

/** One stored outbox row, as far as a spec reads it. */
export interface StoredOutboxRow {
    /** When the relay published it, or null while it waits. */
    readonly published_at: Date | null
}

/** The outbox rows of one event key, as another connection sees them. */
export const outboxRowsOf = (manager: EntityManager, dedupeKey: string): Promise<ReadonlyArray<StoredOutboxRow>> =>
    manager.query<Array<StoredOutboxRow>>(OUTBOX_ROWS_OF, [dedupeKey])

/** A statement the database itself refuses, which rolls the caller's transaction back. */
export const failTransaction = async (manager: EntityManager): Promise<void> => {
    await manager.query(FAILING_STATEMENT)
}
