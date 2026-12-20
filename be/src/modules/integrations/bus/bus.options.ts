import type { BusAdapterConfig } from "@starci/bus"

/** Options accepted by `AppBusModule.register`. */
export interface AppBusOptions {
    /** Injection token of the TypeORM `EntityManager` of the app's own database, which holds its bus outbox/inbox tables. */
    readonly connection: symbol | string
    /** The schema of the app's own database that owns the bus outbox/inbox SQL functions. */
    readonly schema: string
    /** Transport adapter configuration (`event-emitter`, `nats`, or `custom`). Defaults to `event-emitter`. */
    readonly adapter?: BusAdapterConfig
    /** When true, only `BUS` (outbox writer) and `InboxDeduplicator` are registered without a relay or transport. */
    readonly outboxOnly?: boolean
    /** Outbox relay polling interval in milliseconds. */
    readonly pollIntervalMs?: number
    /** Maximum outbox rows relayed per batch. */
    readonly batchSize?: number
    /** Registers the bus providers globally. */
    readonly isGlobal?: boolean
}
