import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { AiGatewayOptions } from "@modules/integrations/ai-gateway"
import type { SepayOptions } from "@modules/integrations/sepay"
import type { PayosOptions } from "@modules/integrations/payos"
import type { PurchaseOptions } from "@modules/domain/purchase"
import type { CliEnv } from "./cli.env"

/** The database connections handed to the cli composition root: commerce, core and career always, identity when declared. */
export interface CliDatabaseOptions {
    /** The identity database connection, when declared. */
    readonly identity?: DatabaseConnectionOptions | undefined
    /** The commerce database connection, always declared: the entitlement capability reads it. */
    readonly commerce: DatabaseConnectionOptions
    /** The core learning database connection, always declared: the inbox, the jobs and the learning modules read it. */
    readonly core: DatabaseConnectionOptions
    /** The career database connection, always declared: the career and project capabilities read it. */
    readonly career: DatabaseConnectionOptions
}

/** The parsed configuration handed to the cli composition root. */
export interface CliAppOptions {
    /** The selected database connections before their owners' entities are bound. */
    readonly databases: CliDatabaseOptions
    /** The active database connections in registration order. */
    readonly databaseConnections: ReadonlyArray<DatabaseConnectionOptions>
    /** The SePay channel, or null when this instance serves no SePay rail. */
    readonly sepay: SepayOptions | null
    /** The payOS channel, or null when this instance serves no payOS rail. */
    readonly payos: PayosOptions | null
    /** The purchase settings: the provider return base. */
    readonly purchase: PurchaseOptions
    /** The AI pool the bank calibration grades through, or null when this instance has none. */
    readonly aiGateway: AiGatewayOptions | null
    /** The career settings: whether the development seed of experience items may run. */
    readonly career: CliEnv["career"]
    /** The entitlement settings: whether the development grant of Premium may run. */
    readonly entitlement: CliEnv["entitlement"]
    /** The mcp settings the semantic index reads: the local embedder and the harness content checkout. */
    readonly mcp: CliEnv["mcp"]
    /** The object storage the content import stores the harness and lesson tarballs in. */
    readonly objectStorage: CliEnv["objectStorage"]
}

/** Passes the parsed environment to composition without adding registrations. */
export const createCliAppOptions = (env: CliEnv): CliAppOptions => ({
    databases: env.databases,
    databaseConnections: env.databaseConnections,
    sepay: env.sepay,
    payos: env.payos,
    purchase: env.purchase,
    aiGateway: env.aiGateway,
    career: env.career,
    entitlement: env.entitlement,
    mcp: env.mcp,
    objectStorage: env.objectStorage,
})
