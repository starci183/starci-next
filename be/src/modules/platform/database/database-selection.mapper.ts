import type { DatabaseConnectionOptions } from "./database.options"

/**
 * The databases of the cli, matched to the modules it registers: core (the inbox, the jobs and the learning modules),
 * commerce (the entitlement capability) and career (the career and project capabilities) are always opened; identity,
 * which no module of the cli reads, only when `IDENTITY_DB_URL` is declared. Parsed by `parseDatabaseConfig` in `cli.env.ts`.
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
}

/** The connections the cli opens, in registration order: identity when declared, then commerce, core and career. */
export const cliDatabaseConnections = (selection: CliDatabaseSelection): ReadonlyArray<DatabaseConnectionOptions> => {
    const required = [selection.commerce, selection.core, selection.career]
    return selection.identity === undefined ? required : [selection.identity, ...required]
}
