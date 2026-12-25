import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { AiGatewayOptions } from "@modules/integrations/ai-gateway"
import type { CareerWorkerEnv } from "./career-worker.env"
import type { LoggingOptions } from "@modules/platform/logging"

/** Everything the career-worker app needs from its environment, parsed by `career-worker.env.ts` and handed to `AppModule.register`. */
export interface CareerWorkerOptions {
    /** Where the lines of the log go. */
    readonly logging: LoggingOptions
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The career database connection. */
    readonly database: DatabaseConnectionOptions
    /** BullMQ queue and outbox relay settings. */
    readonly queue: CareerWorkerEnv["queue"]
    /** Durable jobs runner and lease settings. */
    readonly jobs: CareerWorkerEnv["jobs"]
    /** NATS-backed application bus settings. */
    readonly bus: CareerWorkerEnv["bus"]
    /** The AI pool of the project coach, or null when this instance has none. */
    readonly aiGateway: AiGatewayOptions | null
    /** Parsed career settings. */
    readonly career: CareerWorkerEnv["career"]
    /** Parsed project settings. */
    readonly project: CareerWorkerEnv["project"]
    /** Parsed probe transport options. */
    readonly probe: CareerWorkerEnv["probe"]
    /** The object storage the career projections read the harness build records and Essentials definitions from. */
    readonly objectStorage: CareerWorkerEnv["objectStorage"]
}
