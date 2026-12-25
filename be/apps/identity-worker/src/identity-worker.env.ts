import { parseBusConfig } from "@modules/integrations/bus"
import { type EnvSource, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseLoggingConfig } from "@modules/platform/logging"

/** The identity-worker environment values required before composition. */
export interface IdentityWorkerEnv {
    /** Where the lines of the log go: stdout and stderr, and Loki when the environment declares LOKI_URL. */
    readonly logging: ReturnType<typeof parseLoggingConfig>
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** The identity database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** The NATS bus adapter and outbox relay settings. */
    readonly bus: ReturnType<typeof parseBusConfig>
}

/** Reads the bus settings and refuses any transport but NATS: an in-process one would relay the outbox to nobody and hear nothing. */
const readNatsBus = (env: EnvSource): ReturnType<typeof parseBusConfig> => {
    env.enum("BUS_TRANSPORT", ["nats"])
    return parseBusConfig(env)
}

/** Reads the identity-worker environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readIdentityWorkerEnv = (env: EnvSource): IdentityWorkerEnv => ({
    logging: parseLoggingConfig(env, "identity-worker"),
    keysToFill: placeholderKeys(env),
    database: parseDatabaseConfig(env, "identity"),
    bus: readNatsBus(env),
})
