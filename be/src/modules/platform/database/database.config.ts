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

/** Whether the named database is declared (its `<NAME>_DB_URL` key is set): the optional connections are opened only then. */
export const declaresDatabase = (env: EnvSource, name: DatabaseName): boolean => {
    switch (name) {
        case "identity":
            return env.has("IDENTITY_DB_URL")
        case "commerce":
            return env.has("COMMERCE_DB_URL")
        case "core":
            return env.has("CORE_DB_URL")
        case "career":
            return env.has("CAREER_DB_URL")
    }
}
