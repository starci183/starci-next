import type { EnvSource } from "@modules/platform/config"
import {
    cliDatabaseConnections,
    declaresDatabase,
    parseDatabaseConfig,
    type CliDatabaseSelection,
    type DatabaseConnectionOptions,
} from "@modules/platform/database"
import { parseCareerConfig } from "@modules/domain/career"
import { parseEntitlementConfig } from "@modules/domain/entitlement"
import type { PurchaseOptions } from "@modules/domain/purchase"
import { parseMcpConfig } from "@modules/domain/mcp"
import { parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseObjectStorageConfig } from "@modules/integrations/object-storage"
import { parseSepayConfig } from "@modules/integrations/sepay"
import { parsePayosConfig } from "@modules/integrations/payos"

/**
 * Parsed database connection options for the four StarCi Next databases. Commerce, core and career are required because
 * modules the cli registers read them; identity, which none reads, activates only when `IDENTITY_DB_URL` is declared.
 */
export interface CliDatabasesEnv {
    /** The identity database connection (`IDENTITY_DB_URL`), or undefined when it is not declared. */
    readonly identity?: DatabaseConnectionOptions | undefined
    /** The commerce database connection (`COMMERCE_DB_URL`), always declared: the entitlement capability reads it. */
    readonly commerce: DatabaseConnectionOptions
    /** The core learning database connection (`CORE_DB_URL`), always declared: the inbox, the jobs and the learning modules read it. */
    readonly core: DatabaseConnectionOptions
    /** The career database connection (`CAREER_DB_URL`), always declared: the career and project capabilities read it. */
    readonly career: DatabaseConnectionOptions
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
    /** The purchase capability: where a provider sends the buyer back to; the cli starts no checkout. */
    readonly purchase: PurchaseOptions
    /** The AI pool the bank calibration grades through, or null when the environment declares none. */
    readonly aiGateway: ReturnType<typeof parseAiGatewayConfig>
    /** The career settings: whether the development seed of experience items may run. */
    readonly career: ReturnType<typeof parseCareerConfig>
    /** The entitlement settings: whether the development grant of Premium may run. */
    readonly entitlement: ReturnType<typeof parseEntitlementConfig>
    /** The mcp settings the semantic index reads: the local embedder and the harness content checkout. */
    readonly mcp: ReturnType<typeof parseMcpConfig>
    /** The object storage the content import stores the harness and lesson tarballs in before it announces them. */
    readonly objectStorage: ReturnType<typeof parseObjectStorageConfig>
}

/**
 * Reads the cli environment before composition; secrets use `_FILE` first. `COMMERCE_DB_URL`, `CORE_DB_URL` and
 * `CAREER_DB_URL` are required and an absent one refuses with `CONFIG_KEY_MISSING` naming the key; `IDENTITY_DB_URL` is optional.
 */
export const readCliEnv = (env: EnvSource): CliEnv => {
    // Commerce, core and career are required: the entitlement, learning, career and project modules every command composes read them.
    const databases: CliDatabaseSelection = {
        identity: declaresDatabase(env, "identity") ? parseDatabaseConfig(env, "identity") : undefined,
        commerce: parseDatabaseConfig(env, "commerce"),
        core: parseDatabaseConfig(env, "core"),
        career: parseDatabaseConfig(env, "career"),
    }
    return {
        databases,
        databaseConnections: cliDatabaseConnections(databases),
        sepay: parseSepayConfig(env),
        payos: parsePayosConfig(env),
        purchase: { returnBaseUrl: env.optional("PURCHASE_RETURN_BASE_URL") ?? "" },
        aiGateway: parseAiGatewayConfig(env),
        career: parseCareerConfig(env),
        entitlement: parseEntitlementConfig(env),
        mcp: parseMcpConfig(env),
        objectStorage: parseObjectStorageConfig(env),
    }
}
