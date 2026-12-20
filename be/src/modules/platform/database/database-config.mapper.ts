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
 * The databases of the cli, matched to the modules it registers: core (the inbox, the jobs and the learning modules),
 * commerce (the entitlement capability) and career (the career and project capabilities) are always opened; identity,
 * which no module of the cli reads, only when `IDENTITY_DB_URL` is declared.
 */
export interface CliDatabaseSelection {
    /** The identity database connection (`IDENTITY_DB_URL`), or undefined when it is not declared. */
    readonly identity: DatabaseConnectionOptions | undefined
    /** The commerce database connection (`COMMERCE_DB_URL`), always present: the entitlement capability reads it. */
    readonly commerce: DatabaseConnectionOptions
    /** The core learning database connection (`CORE_DB_URL`), always present: the inbox, the jobs and the learning modules read it. */
    readonly core: DatabaseConnectionOptions
    /** The career database connection (`CAREER_DB_URL`), always present: the career and project capabilities read it. */
    readonly career: DatabaseConnectionOptions
    /** The connections to open, in registration order: identity when declared, then commerce, core and career. */
    readonly connections: ReadonlyArray<DatabaseConnectionOptions>
}

/**
 * Reads the databases of the cli. A missing or empty `COMMERCE_DB_URL`, `CORE_DB_URL` or `CAREER_DB_URL` refuses at boot
 * with `CONFIG_KEY_MISSING` naming the key, instead of composing a module over a connection that is never opened.
 */
export const parseCliDatabaseSelection = (env: EnvSource): CliDatabaseSelection => {
    const identity = env.has("IDENTITY_DB_URL") ? parseDatabaseConfig(env, "identity") : undefined
    const commerce = parseDatabaseConfig(env, "commerce")
    const core = parseDatabaseConfig(env, "core")
    const career = parseDatabaseConfig(env, "career")
    const required = [commerce, core, career]
    const connections = identity === undefined ? required : [identity, ...required]
    return { identity, commerce, core, career, connections }
}
