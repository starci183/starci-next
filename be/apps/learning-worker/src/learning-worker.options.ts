import type { AppBusConfig } from "@modules/integrations/bus"
import type { DatabaseConnectionOptions } from "@modules/platform/database"
import type { HttpOptions } from "@modules/platform/http"
import type { JobsConfig } from "@modules/platform/jobs"
import type { QueueConfig } from "@modules/platform/queue"

/** Everything learning-worker needs from its environment, parsed by `learning-worker.env.ts` and handed to `AppModule.register`. */
export interface LearningWorkerOptions {
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: HttpOptions
    /** The core database connection. */
    readonly database: DatabaseConnectionOptions
    /** Queue relay and BullMQ worker settings. */
    readonly queue: QueueConfig
    /** Fenced job runner settings. */
    readonly jobs: JobsConfig
    /** Event bus transport and outbox relay settings. */
    readonly bus: AppBusConfig
}
