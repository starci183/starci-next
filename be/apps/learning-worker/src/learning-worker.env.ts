import { parseBusConfig, type AppBusConfig } from "@modules/integrations/bus"
import type { EnvSource } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseQueueConfig, type QueueConfig } from "@modules/platform/queue"

/** Fenced job runner settings parsed from the worker environment. */
export interface LearningWorkerJobsEnv {
    /** Worker identifier stamped onto claimed jobs. */
    readonly workerId: string
    /** Claim lease duration in milliseconds. */
    readonly leaseMs: number
    /** Build version stamped onto parked jobs. */
    readonly build: string
}

const DEFAULT_QUEUE_CONFIG: QueueConfig = {
    redisHost: "127.0.0.1",
    redisPort: 6379,
    redisDb: 0,
    prefix: "queue",
    relayIntervalMs: 200,
    relayBatch: 50,
    concurrency: 5,
}

const readWorkerBusConfig = (env: EnvSource): AppBusConfig => {
    if (env.has("BUS_TRANSPORT")) return parseBusConfig(env)
    if (env.has("NATS_URL")) {
        return {
            adapter: {
                kind: "nats",
                servers: [env.string("NATS_URL")],
                stream: env.optional("BUS_NATS_STREAM") ?? "STARCI_EVENTS",
            },
            pollIntervalMs: env.int("BUS_POLL_INTERVAL_MS", 250),
            batchSize: env.int("BUS_BATCH_SIZE", 50),
        }
    }
    return parseBusConfig(env)
}

/** The learning-worker environment values required before composition. */
export interface LearningWorkerEnv {
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The core database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** Queue relay and BullMQ worker settings. */
    readonly queue: QueueConfig
    /** Fenced job runner settings. */
    readonly jobs: LearningWorkerJobsEnv
    /** Event bus transport and outbox relay settings. */
    readonly bus: AppBusConfig
}

/** Reads the learning-worker environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readLearningWorkerEnv = (env: EnvSource): LearningWorkerEnv => ({
    http: parseHttpConfig(env),
    database: parseDatabaseConfig(env, "core"),
    queue: env.has("QUEUE_REDIS_HOST") ? parseQueueConfig(env) : DEFAULT_QUEUE_CONFIG,
    jobs: {
        workerId: env.optional("JOBS_WORKER_ID") ?? "worker",
        leaseMs: env.duration("JOBS_LEASE", 60_000),
        build: env.optional("APP_BUILD_VERSION") ?? "unversioned",
    },
    bus: readWorkerBusConfig(env),
})
