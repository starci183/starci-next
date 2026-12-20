import type { Secret } from "@modules/platform/config"

/** An entity class as TypeORM registers it. */
export type EntityClass = new () => object

/** What the core connection parser reads from the environment. */
export interface DatabaseConnectionConfig {
    /** The logical connection name declared in `hfs.json`. */
    readonly name: string
    /** The PostgreSQL provider; schema changes remain under `db/migrations`. */
    readonly provider: "postgres"
    /** The dedicated least-privilege application role's connection URL. */
    readonly url: Secret
}

/** Runtime connection options for one isolated PostgreSQL database. */
export interface DatabaseConnectionOptions extends DatabaseConnectionConfig {
    /** The schema named by the `hfs.json` isolation contract. */
    readonly schema?: string
    /** The most connections the pool opens (`CORE_DB_POOL_MAX`, default 20). */
    readonly poolMax?: number
    /** How long a caller waits for a free connection before it fails with a retryable error, milliseconds (`CORE_DB_ACQUIRE_TIMEOUT`, default 10 s). */
    readonly acquireTimeoutMs?: number
    /** Defer opening the pool when composing a root without network access. */
    readonly manualInitialization?: boolean
}

/** Entity list scoped to one named database connection. */
export interface DatabaseConnectionEntities {
    /** The logical connection name declared in `hfs.json`. */
    readonly name: string
    /** The TypeORM entities owned by this connection. */
    readonly entities: ReadonlyArray<EntityClass>
}

/** Options of the database capability. */
export interface DatabaseOptions {
    /** The connections this app opens; one per physical database. */
    readonly connections: ReadonlyArray<DatabaseConnectionOptions>
    /** The TypeORM entities the connections map: `<NAME>_ENTITIES` of `@modules/platform/database/entities`, passed by the app's composition root only. */
    readonly entities?: ReadonlyArray<EntityClass>
    /** Per-connection entity lists for multi-database runners such as the CLI. */
    readonly entitiesByConnection?: ReadonlyArray<DatabaseConnectionEntities>
}
