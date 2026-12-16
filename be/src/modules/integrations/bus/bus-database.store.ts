import type { BusOutboxRow, BusStorePort } from "@starci/bus"
import { Injectable } from "@nestjs/common"
import type { EntityManager } from "typeorm"
import { callDbFunction } from "@modules/platform/database"
import { eachInOrder, isRecord } from "@modules/platform/primitives"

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

const isEntityManager = (value: unknown): value is EntityManager =>
    typeof value === "object" && value !== null && "query" in value && typeof value.query === "function"

const toIsoString = (value: unknown): string => {
    if (value instanceof Date) return value.toISOString()
    if (typeof value === "string" && value.length > 0) return value
    return new Date().toISOString()
}

const mapOutboxRow = (row: RawMessageOutboxRow): BusOutboxRow => {
    const headers = isRecord(row.headers) ? row.headers : {}
    const version = typeof headers["version"] === "number" ? headers["version"] : 1
    const dedupeKey = typeof headers["dedupeKey"] === "string" ? headers["dedupeKey"] : (row.aggregate_id ?? row.id)
    const correlationId = typeof headers["correlationId"] === "string" ? headers["correlationId"] : ""
    const occurredAt = toIsoString(headers["occurredAt"] ?? row.created_at)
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

@Injectable()
/** TypeORM-backed `BusStorePort` delegating all `message_outbox` and `message_inbox` SQL operations to `callDbFunction`. */
export class BusDatabaseStore implements BusStorePort {
    private readonly schema: string
    private readonly workerId: string
    private readonly leaseSeconds: number

    constructor(
        private readonly entityManager: EntityManager,
        schema: string = DEFAULT_BUS_SCHEMA,
        workerId: string = DEFAULT_WORKER_ID,
        leaseSeconds: number = DEFAULT_LEASE_SECONDS,
    ) {
        this.schema = schema
        this.workerId = workerId
        this.leaseSeconds = leaseSeconds
    }

    /** Inserts one domain event into `message_outbox` inside the caller's transaction. */
    async writeOutbox(tx: unknown, row: BusOutboxRow): Promise<void> {
        const manager = isEntityManager(tx) ? tx : this.entityManager
        const headers = {
            version: row.version,
            dedupeKey: row.dedupeKey,
            correlationId: row.correlationId,
            occurredAt: row.occurredAt,
        }
        await callDbFunction(manager, `${this.schema}.message_outbox_enqueue`, [
            row.id,
            row.topic,
            row.topic,
            row.topic,
            row.dedupeKey,
            JSON.stringify(row.payload),
            JSON.stringify(headers),
            row.occurredAt,
        ])
    }

    /** Claims up to `limit` pending outbox rows in insertion order. */
    async readPending(limit: number): Promise<readonly BusOutboxRow[]> {
        const rows = await callDbFunction<RawMessageOutboxRow>(
            this.entityManager,
            `${this.schema}.message_outbox_claim`,
            [this.workerId, limit, this.leaseSeconds, new Date().toISOString()],
        )
        return rows.map(mapOutboxRow)
    }

    /** Marks the given outbox row ids as published. */
    async markSent(ids: readonly string[]): Promise<void> {
        if (ids.length === 0) return
        const now = new Date().toISOString()
        await eachInOrder(ids, async (id) => {
            await callDbFunction(this.entityManager, `${this.schema}.message_outbox_mark_published`, [id, now])
        })
    }

    /** Claims `(consumer, eventId)` in `message_inbox` inside `tx`; returns true on first claim and false on duplicate. */
    async claimInbox(tx: unknown, consumer: string, dedupeKey: string): Promise<boolean> {
        const manager = isEntityManager(tx) ? tx : this.entityManager
        const [row] = await callDbFunction<RawInboxClaimRow>(manager, `${this.schema}.message_inbox_claim`, [
            consumer,
            dedupeKey,
            "",
            "{}",
            new Date().toISOString(),
        ])
        return Boolean(row?.message_inbox_claim ?? row?.claimed ?? false)
    }

    /** Runs `work` inside one atomic database transaction on the owning connection. */
    withTransaction<TResult>(work: (tx: unknown) => Promise<TResult>): Promise<TResult> {
        return this.entityManager.transaction((tx) => work(tx))
    }
}
