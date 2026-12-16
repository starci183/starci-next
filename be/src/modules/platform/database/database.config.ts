import type { EnvSource } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "./database.options"
import type { DatabaseName } from "./database.type"

const ENV_PREFIX: Readonly<Record<DatabaseName, string>> = {
    identity: "IDENTITY_DB",
    commerce: "COMMERCE_DB",
    core: "CORE_DB",
    career: "CAREER_DB",
}

/** Reads the least-privilege PostgreSQL connection for the named database with no default. */
export const parseDatabaseConfig = (env: EnvSource, name: DatabaseName): DatabaseConnectionOptions => {
    const prefix = ENV_PREFIX[name]
    return {
        name,
        provider: "postgres",
        url: env.secret(`${prefix}_URL`),
        schema: env.string(`${prefix}_SCHEMA`),
        poolMax: env.int(`${prefix}_POOL_MAX`, 20),
        acquireTimeoutMs: env.duration(`${prefix}_ACQUIRE_TIMEOUT`, 10_000),
    }
}
