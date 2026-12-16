import type { EnvSource } from "@modules/platform/config"
import { parseDatabaseConfig, type DatabaseConnectionOptions } from "@modules/platform/database"
import { parseCareerConfig } from "@modules/domain/career"
import { parseEntitlementConfig } from "@modules/domain/entitlement"
import { parseMcpConfig } from "@modules/domain/mcp"
import { parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseSepayConfig } from "@modules/integrations/sepay"
import { parsePayosConfig } from "@modules/integrations/payos"

/** Parsed database connection options for the four StarCi Next databases; each activates when its `*_DB_URL` is declared. */
export interface CliDatabasesEnv {
    /** The identity database connection (`IDENTITY_DB_URL`), or undefined when not selected for this command. */
    readonly identity?: ReturnType<typeof parseDatabaseConfig> | undefined
    /** The commerce database connection (`COMMERCE_DB_URL`), or undefined when not selected for this command. */
    readonly commerce?: ReturnType<typeof parseDatabaseConfig> | undefined
    /** The core learning database connection (`CORE_DB_URL`), or undefined when not selected for this command. */
    readonly core?: ReturnType<typeof parseDatabaseConfig> | undefined
    /** The career database connection (`CAREER_DB_URL`), or undefined when not selected for this command. */
    readonly career?: ReturnType<typeof parseDatabaseConfig> | undefined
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

/** Reads the cli environment before composition; database connections activate when their `*_DB_URL` is declared, and secrets use `_FILE` first. */
export const readCliEnv = (env: EnvSource): CliEnv => {
    const databases: CliDatabasesEnv = {
        identity: env.has("IDENTITY_DB_URL") ? parseDatabaseConfig(env, "identity") : undefined,
        commerce: env.has("COMMERCE_DB_URL") ? parseDatabaseConfig(env, "commerce") : undefined,
        core: env.has("CORE_DB_URL") ? parseDatabaseConfig(env, "core") : undefined,
        career: env.has("CAREER_DB_URL") ? parseDatabaseConfig(env, "career") : undefined,
    }
    const databaseConnections: Array<DatabaseConnectionOptions> = []
    if (databases.identity !== undefined) databaseConnections.push(databases.identity)
    if (databases.commerce !== undefined) databaseConnections.push(databases.commerce)
    if (databases.core !== undefined) databaseConnections.push(databases.core)
    if (databases.career !== undefined) databaseConnections.push(databases.career)
    return {
        databases,
        databaseConnections,
        sepay: parseSepayConfig(env),
        payos: parsePayosConfig(env),
        aiGateway: parseAiGatewayConfig(env),
        career: parseCareerConfig(env),
        entitlement: parseEntitlementConfig(env),
        mcp: parseMcpConfig(env),
    }
}
