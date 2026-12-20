import type { EnvSource } from "@modules/platform/config"
import { parseCoreDatabaseSelection, type DatabaseConnectionOptions } from "@modules/platform/database"
import { parseCareerConfig } from "@modules/domain/career"
import { parseEntitlementConfig } from "@modules/domain/entitlement"
import { parseMcpConfig } from "@modules/domain/mcp"
import { parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseSepayConfig } from "@modules/integrations/sepay"
import { parsePayosConfig } from "@modules/integrations/payos"

/**
 * Parsed database connection options for the four StarCi Next databases. The core database is required: the inbox and the
 * jobs capability every command composes live on it. The others activate when their `*_DB_URL` is declared.
 */
export interface CliDatabasesEnv {
    /** The identity database connection (`IDENTITY_DB_URL`), or undefined when not selected for this command. */
    readonly identity?: DatabaseConnectionOptions | undefined
    /** The commerce database connection (`COMMERCE_DB_URL`), or undefined when not selected for this command. */
    readonly commerce?: DatabaseConnectionOptions | undefined
    /** The core learning database connection (`CORE_DB_URL`), always declared: the inbox and the jobs capability run on it. */
    readonly core: DatabaseConnectionOptions
    /** The career database connection (`CAREER_DB_URL`), or undefined when not selected for this command. */
    readonly career?: DatabaseConnectionOptions | undefined
}

/** The cli environment values required before composition. */
export interface CliEnv {
    /** The selected database connections (`identity`, `commerce`, `core`, `career`). */
    readonly databases: CliDatabasesEnv
    /** The active database connections in registration order. */
    readonly databaseConnections: ReadonlyArray<DatabaseConnectionOptions>
    /** The SePay channel, or null when the environment declares none. */
    readonly sepay: ReturnType<typeof parseSepayConfig>
    /** The payOS channel, or null when the environment declares none. */
    readonly payos: ReturnType<typeof parsePayosConfig>
    /** The AI pool the bank calibration grades through, or null when the environment declares none. */
    readonly aiGateway: ReturnType<typeof parseAiGatewayConfig>
    /** The career settings: whether the development seed of experience items may run. */
    readonly career: ReturnType<typeof parseCareerConfig>
    /** The entitlement settings: whether the development grant of Premium may run. */
    readonly entitlement: ReturnType<typeof parseEntitlementConfig>
    /** The mcp settings the semantic index reads: the local embedder and the harness content checkout. */
    readonly mcp: ReturnType<typeof parseMcpConfig>
}

/**
 * Reads the cli environment before composition; secrets use `_FILE` first. `CORE_DB_URL` is required and its absence
 * refuses with `CONFIG_KEY_MISSING` naming the key; the other database connections activate when their `*_DB_URL` is declared.
 */
export const readCliEnv = (env: EnvSource): CliEnv => {
    // Core is required: the inbox and the jobs capability of every command run against the core database.
    const { connections, ...databases } = parseCoreDatabaseSelection(env)
    return {
        databases,
        databaseConnections: connections,
        sepay: parseSepayConfig(env),
        payos: parsePayosConfig(env),
        aiGateway: parseAiGatewayConfig(env),
        career: parseCareerConfig(env),
        entitlement: parseEntitlementConfig(env),
        mcp: parseMcpConfig(env),
    }
}
