import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { IdentityWorkerEnv } from "./identity-worker.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything identity-worker needs from its environment, parsed by `identity-worker.env.ts` and handed to `AppModule.register`. */
export interface IdentityWorkerOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** The identity database connection. */
    readonly database: DatabaseConnectionOptions
    /** Parsed NATS bus adapter and outbox relay settings. */
    readonly bus: IdentityWorkerEnv["bus"]
}
