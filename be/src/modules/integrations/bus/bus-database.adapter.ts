import type { BusOutboxRow, BusStorePort } from "@starci/bus"
import type { EntityManager } from "typeorm"
import type { Clock } from "@modules/platform/clock"
import { callDbFunction } from "@modules/platform/database"
import { eachInOrder, isRecord } from "@modules/platform/primitives"
import { outboxSchemaOf } from "./bus-schema.policy"

const DEFAULT_BUS_SCHEMA = "public"
const DEFAULT_WORKER_ID = "bus-relay"
const DEFAULT_LEASE_SECONDS = 30

interface RawMessageOutboxRow {
    readonly id: string
    readonly event_id?: string
    readonly topic: string
    readonly aggregate_id?: string
    readonly payload: unknown
    readonly headers?: unknown
    readonly created_at?: string | Date
}

interface RawInboxClaimRow {
    readonly message_inbox_claim?: boolean
    readonly claimed?: boolean
}

/** Configuration for creating a TypeORM-backed bus store adapter. */
export interface BusDatabaseStoreConfig {
    /** The TypeORM manager whose connection runs the bus SQL functions. */
    readonly entityManager: EntityManager
    /** Source of the current time used for timestamps and lease expiry. */
    readonly clock: Clock
    /** Postgres schema holding the bus functions; defaults to "public" when omitted. */
    readonly schema?: string
    /** Identifier this relay claims outbox rows under; defaults to "bus-relay" when omitted. */
    readonly workerId?: string
    /** How long in seconds an outbox claim stays held before others may take it; defaults to 30. */
    readonly leaseSeconds?: number
}

const isEntityManager = (value: unknown): value is EntityManager =>
    typeof value === "object" && value !== null && "query" in value && typeof value.query === "function"

const toIsoString = (value: unknown, clock: Clock): string => {
    if (value instanceof Date) return value.toISOString()
    if (typeof value === "string" && value.length > 0) return value
    return clock.now().toISOString()
}

const mapOutboxRow = (row: RawMessageOutboxRow, clock: Clock): BusOutboxRow => {
    const headers = isRecord(row.headers) ? row.headers : {}
    const version = typeof headers["version"] === "number" ? headers["version"] : 1
    const dedupeKey = typeof headers["dedupeKey"] === "string" ? headers["dedupeKey"] : (row.aggregate_id ?? row.id)
    const correlationId = typeof headers["correlationId"] === "string" ? headers["correlationId"] : ""
    const occurredAt = toIsoString(headers["occurredAt"] ?? row.created_at, clock)
    return {
        id: row.id,
        topic: row.topic,
        version,
        payload: row.payload,
        dedupeKey,
        correlationId,
        occurredAt,
    }
}

/** Builds a TypeORM-backed `BusStorePort` delegating all `message_outbox` and `message_inbox` SQL operations to `callDbFunction`. */
export const createBusDatabaseStore = (config: BusDatabaseStoreConfig): BusStorePort => {
    const { entityManager, clock } = config
    const schema = config.schema ?? DEFAULT_BUS_SCHEMA
    const workerId = config.workerId ?? DEFAULT_WORKER_ID
    const leaseSeconds = config.leaseSeconds ?? DEFAULT_LEASE_SECONDS

    return {
        async writeOutbox(tx: unknown, row: BusOutboxRow): Promise<void> {
            const manager = isEntityManager(tx) ? tx : entityManager
            const target = isEntityManager(tx) ? outboxSchemaOf(tx, schema) : schema
            const headers = {
                version: row.version,
                dedupeKey: row.dedupeKey,
                correlationId: row.correlationId,
                occurredAt: row.occurredAt,
            }
            await callDbFunction(manager, `${target}.message_outbox_enqueue`, [
                row.id,
                row.topic,
                row.topic,
                row.topic,
                row.dedupeKey,
                JSON.stringify(row.payload),
                JSON.stringify(headers),
                row.occurredAt,
            ])
        },

        async readPending(limit: number): Promise<ReadonlyArray<BusOutboxRow>> {
            const rows = await callDbFunction<RawMessageOutboxRow>(entityManager, `${schema}.message_outbox_claim`, [
                workerId,
                limit,
                leaseSeconds,
                clock.now().toISOString(),
            ])
            return rows.map((row) => mapOutboxRow(row, clock))
        },

        async markSent(ids: ReadonlyArray<string>): Promise<void> {
            if (ids.length === 0) return
            const now = clock.now().toISOString()
            await eachInOrder(ids, async (id) => {
                await callDbFunction(entityManager, `${schema}.message_outbox_mark_published`, [id, now])
            })
        },

        async claimInbox(tx: unknown, consumer: string, dedupeKey: string): Promise<boolean> {
            const manager = isEntityManager(tx) ? tx : entityManager
            const target = isEntityManager(tx) ? outboxSchemaOf(tx, schema) : schema
            const [row] = await callDbFunction<RawInboxClaimRow>(manager, `${target}.message_inbox_claim`, [
                consumer,
                dedupeKey,
                "",
                "{}",
                clock.now().toISOString(),
            ])
            return Boolean(row?.message_inbox_claim ?? row?.claimed ?? false)
        },

        withTransaction<TResult>(work: (tx: unknown) => Promise<TResult>): Promise<TResult> {
            return entityManager.transaction((tx) => work(tx))
        },
    }
}
