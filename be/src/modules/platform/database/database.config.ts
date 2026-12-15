import type { EnvSource } from "@modules/platform/config"
import type { DatabaseConnectionOptions } from "./database.options"
import { CORE_CONNECTION } from "./database.connection"

/** Reads the least-privilege PostgreSQL connection with no default. */
export const parseDatabaseConfig = (env: EnvSource, name: typeof CORE_CONNECTION): DatabaseConnectionOptions => ({
    name,
    provider: "postgres",
    url: env.secret("CORE_DB_URL"),
    schema: env.string("CORE_DB_SCHEMA"),
    poolMax: env.int("CORE_DB_POOL_MAX", 20),
    acquireTimeoutMs: env.duration("CORE_DB_ACQUIRE_TIMEOUT", 10_000),
})
