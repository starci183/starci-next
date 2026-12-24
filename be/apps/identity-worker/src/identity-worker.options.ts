import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { IdentityWorkerEnv } from "./identity-worker.env"

/** Everything identity-worker needs from its environment, parsed by `identity-worker.env.ts` and handed to `AppModule.register`. */
export interface IdentityWorkerOptions {
    /** The identity database connection. */
    readonly database: DatabaseConnectionOptions
    /** Parsed NATS bus adapter and outbox relay settings. */
    readonly bus: IdentityWorkerEnv["bus"]
}
