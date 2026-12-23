import { parseBusConfig } from "@modules/integrations/bus"
import { type EnvSource, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseJobsConfig } from "@modules/platform/jobs"
import { parseQueueConfig } from "@modules/platform/queue"

/** The learning-worker environment values required before composition. */
export interface LearningWorkerEnv {
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The core database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** Queue relay and BullMQ worker settings. */
    readonly queue: ReturnType<typeof parseQueueConfig>
    /** Fenced job runner settings. */
    readonly jobs: ReturnType<typeof parseJobsConfig>
    /** Event bus transport and outbox relay settings. */
    readonly bus: ReturnType<typeof parseBusConfig>
}

/** Reads the learning-worker environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readLearningWorkerEnv = (env: EnvSource): LearningWorkerEnv => ({
    keysToFill: placeholderKeys(env),
    http: parseHttpConfig(env),
    database: parseDatabaseConfig(env, "core"),
    queue: parseQueueConfig(env),
    jobs: parseJobsConfig(env),
    bus: parseBusConfig(env),
})
