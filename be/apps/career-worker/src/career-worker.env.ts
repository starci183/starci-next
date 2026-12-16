import type { EnvSource } from "@modules/platform/config"
import { parseBusConfig } from "@modules/integrations/bus"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseQueueConfig } from "@modules/platform/queue"
import { parseCareerConfig } from "@modules/domain/career"
import { parseProjectConfig } from "@modules/domain/project"
import { parseRelayConfig } from "@modules/domain/relay"
import { parseAiGatewayConfig } from "@modules/integrations/ai-gateway"
import { parseProbeConfig } from "@modules/integrations/probe"

/** Durable jobs runner and lease settings parsed from the worker environment. */
export interface CareerWorkerJobsEnv {
    /** Worker identifier stamped onto claimed jobs. */
    readonly workerId: string
    /** Claim lease duration in milliseconds. */
    readonly leaseMs: number
    /** Build version stamped onto parked jobs. */
    readonly build: string
}

/** The career-worker environment values required before composition. */
export interface CareerWorkerEnv {
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The career database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** BullMQ queue and outbox relay settings. */
    readonly queue: ReturnType<typeof parseQueueConfig>
    /** Durable jobs runner and lease settings. */
    readonly jobs: CareerWorkerJobsEnv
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
    /** The relay capability: pairing code lifetime, confirm page, device limits per plan, and manifest key. */
    readonly relay: ReturnType<typeof parseRelayConfig>
}

/** Reads the career-worker environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readCareerWorkerEnv = (env: EnvSource): CareerWorkerEnv => {
    const jobs: CareerWorkerJobsEnv = {
        build: env.optional("APP_BUILD_VERSION") ?? "unversioned",
        leaseMs: env.duration("JOBS_LEASE", 60_000),
        workerId: env.optional("JOBS_WORKER_ID") ?? "worker",
    }
    return {
        career: parseCareerConfig(env),
        project: parseProjectConfig(env),
        probe: parseProbeConfig(env),
        relay: parseRelayConfig(env, env.optional("AUTH_WEB_ORIGIN") ?? ""),
        aiGateway: parseAiGatewayConfig(env),
        bus: parseBusConfig(env),
        jobs,
        queue: parseQueueConfig(env),
        database: parseDatabaseConfig(env, "career"),
        http: parseHttpConfig(env),
    }
}
