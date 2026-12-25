import { type EnvSource, placeholderKeys } from "@modules/platform/config"
import { parseBusConfig } from "@modules/integrations/bus"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseJobsConfig } from "@modules/platform/jobs"
import { parseQueueConfig } from "@modules/platform/queue"
import { parseCareerConfig } from "@modules/domain/career"
import { parseProjectConfig } from "@modules/domain/project"
import { aiGatewayPlaceholderKeys, parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseObjectStorageConfig } from "@modules/integrations/object-storage"
import { parseProbeConfig } from "@modules/integrations/probe"
import { parseLoggingConfig } from "@modules/platform/logging"

/** The career-worker environment values required before composition. */
export interface CareerWorkerEnv {
    /** Where the lines of the log go: stdout and stderr, and Loki when the environment declares LOKI_URL. */
    readonly logging: ReturnType<typeof parseLoggingConfig>
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The career database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** BullMQ queue and outbox relay settings. */
    readonly queue: ReturnType<typeof parseQueueConfig>
    /** Durable jobs runner and lease settings. */
    readonly jobs: ReturnType<typeof parseJobsConfig>
    /** NATS-backed application bus settings. */
    readonly bus: ReturnType<typeof parseBusConfig>
    /** The AI pool of the project coach, or null when the environment declares no OpenRouter key. */
    readonly aiGateway: ReturnType<typeof parseAiGatewayConfig>
    /** The career capability: experience review SLA, capacity, and hiring bridge thresholds. */
    readonly career: ReturnType<typeof parseCareerConfig>
    /** The project capability: free projects and milestones, probe caps, CI replay window, and AI code read cap. */
    readonly project: ReturnType<typeof parseProjectConfig>
    /** The probe transport options (public addresses only). */
    readonly probe: ReturnType<typeof parseProbeConfig>
    /** The object storage the career projections read the harness build records and Essentials definitions from. */
    readonly objectStorage: ReturnType<typeof parseObjectStorageConfig>
}

/** Reads the career-worker environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readCareerWorkerEnv = (env: EnvSource): CareerWorkerEnv => ({
    logging: parseLoggingConfig(env, "career-worker"),
    keysToFill: [...placeholderKeys(env), ...aiGatewayPlaceholderKeys(env)],
    career: parseCareerConfig(env),
    project: parseProjectConfig(env),
    probe: parseProbeConfig(env),
    aiGateway: parseAiGatewayConfig(env),
    bus: parseBusConfig(env),
    jobs: parseJobsConfig(env),
    queue: parseQueueConfig(env),
    database: parseDatabaseConfig(env, "career"),
    http: parseHttpConfig(env),
    objectStorage: parseObjectStorageConfig(env),
})
