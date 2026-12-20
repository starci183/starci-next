import type { EnvSource } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "./database.options"
import type { DatabaseName } from "./database.type"

const DEFAULT_POOL_MAX = 20
const DEFAULT_ACQUIRE_TIMEOUT_MS = 10_000

/** Reads the least-privilege PostgreSQL connection for the named database with no default. */
export const parseDatabaseConfig = (env: EnvSource, name: DatabaseName): DatabaseConnectionOptions => {
    switch (name) {
        case "identity":
            return {
                name,
                provider: "postgres",
                url: env.secret("IDENTITY_DB_URL"),
                schema: env.string("IDENTITY_DB_SCHEMA"),
                poolMax: env.int("IDENTITY_DB_POOL_MAX", DEFAULT_POOL_MAX),
                acquireTimeoutMs: env.duration("IDENTITY_DB_ACQUIRE_TIMEOUT", DEFAULT_ACQUIRE_TIMEOUT_MS),
            }
        case "commerce":
            return {
                name,
                provider: "postgres",
                url: env.secret("COMMERCE_DB_URL"),
                schema: env.string("COMMERCE_DB_SCHEMA"),
                poolMax: env.int("COMMERCE_DB_POOL_MAX", DEFAULT_POOL_MAX),
                acquireTimeoutMs: env.duration("COMMERCE_DB_ACQUIRE_TIMEOUT", DEFAULT_ACQUIRE_TIMEOUT_MS),
            }
        case "core":
            return {
                name,
                provider: "postgres",
                url: env.secret("CORE_DB_URL"),
                schema: env.string("CORE_DB_SCHEMA"),
                poolMax: env.int("CORE_DB_POOL_MAX", DEFAULT_POOL_MAX),
                acquireTimeoutMs: env.duration("CORE_DB_ACQUIRE_TIMEOUT", DEFAULT_ACQUIRE_TIMEOUT_MS),
            }
        case "career":
            return {
                name,
                provider: "postgres",
                url: env.secret("CAREER_DB_URL"),
                schema: env.string("CAREER_DB_SCHEMA"),
                poolMax: env.int("CAREER_DB_POOL_MAX", DEFAULT_POOL_MAX),
                acquireTimeoutMs: env.duration("CAREER_DB_ACQUIRE_TIMEOUT", DEFAULT_ACQUIRE_TIMEOUT_MS),
            }
    }
}

/**
 * The databases of an app that spans all four (the cli): the core database always, since the inbox and the jobs capability
 * it composes run on it, and each of the others only when its `*_DB_URL` is declared.
 */
export interface CoreDatabaseSelection {
    /** The identity database connection (`IDENTITY_DB_URL`), or undefined when it is not declared. */
    readonly identity: DatabaseConnectionOptions | undefined
    /** The commerce database connection (`COMMERCE_DB_URL`), or undefined when it is not declared. */
    readonly commerce: DatabaseConnectionOptions | undefined
    /** The core learning database connection (`CORE_DB_URL`), always present. */
    readonly core: DatabaseConnectionOptions
    /** The career database connection (`CAREER_DB_URL`), or undefined when it is not declared. */
    readonly career: DatabaseConnectionOptions | undefined
    /** The connections to open, in registration order: identity, commerce, core, career. */
    readonly connections: ReadonlyArray<DatabaseConnectionOptions>
}

/** The connection of an optional database, or undefined when its `<KEY>` is not declared. */
const declaredDatabase = (env: EnvSource, key: string, name: DatabaseName): DatabaseConnectionOptions | undefined =>
    env.has(key) ? parseDatabaseConfig(env, name) : undefined

/**
 * Reads the databases of an app anchored on the core database. A missing or empty `CORE_DB_URL` refuses at boot with
 * `CONFIG_KEY_MISSING` naming the key, instead of composing the inbox and the jobs over a connection that is never opened.
 */
export const parseCoreDatabaseSelection = (env: EnvSource): CoreDatabaseSelection => {
    const identity = declaredDatabase(env, "IDENTITY_DB_URL", "identity")
    const commerce = declaredDatabase(env, "COMMERCE_DB_URL", "commerce")
    const core = parseDatabaseConfig(env, "core")
    const career = declaredDatabase(env, "CAREER_DB_URL", "career")
    const connections = [identity, commerce, core, career].filter(
        (connection): connection is DatabaseConnectionOptions => connection !== undefined,
    )
    return { identity, commerce, core, career, connections }
}
