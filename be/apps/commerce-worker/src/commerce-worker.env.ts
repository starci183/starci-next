import { parseBusConfig } from "@modules/integrations/bus"
import type { EnvSource } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseQueueConfig } from "@modules/platform/queue"
import { parseEntitlementConfig } from "@modules/domain/entitlement"
import type { PurchaseOptions } from "@modules/domain/purchase"
import { parsePayosConfig } from "@modules/integrations/payos"
import { parseSepayConfig } from "@modules/integrations/sepay"

/** Durable jobs runner and lease settings parsed from the worker environment. */
export interface CommerceWorkerJobsEnv {
    /** Worker identifier stamped onto claimed jobs. */
    readonly workerId: string
    /** Claim lease duration in milliseconds. */
    readonly leaseMs: number
    /** Build version stamped onto parked jobs. */
    readonly build: string
}

/** The commerce-worker environment values required before composition. */
export interface CommerceWorkerEnv {
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The commerce database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** The BullMQ / Redis queue relay and worker settings. */
    readonly queue: ReturnType<typeof parseQueueConfig>
    /** The fenced jobs runner settings. */
    readonly jobs: CommerceWorkerJobsEnv
    /** The NATS bus adapter and outbox relay settings. */
    readonly bus: ReturnType<typeof parseBusConfig>
    /** The SePay channel, or null when the environment declares none. */
    readonly sepay: ReturnType<typeof parseSepayConfig>
    /** The payOS channel, or null when the environment declares none. */
    readonly payos: ReturnType<typeof parsePayosConfig>
    /** The purchase capability: where a provider sends the buyer back to. */
    readonly purchase: PurchaseOptions
    /** The entitlement capability: dev-grant switch and free Essentials parts. */
    readonly entitlement: ReturnType<typeof parseEntitlementConfig>
}

/** Reads the commerce-worker environment; missing or invalid values fail boot, and secrets use `_FILE` first. */
export const readCommerceWorkerEnv = (env: EnvSource): CommerceWorkerEnv => ({
    http: parseHttpConfig(env),
    database: parseDatabaseConfig(env, "commerce"),
    queue: parseQueueConfig(env),
    jobs: {
        workerId: env.optional("JOBS_WORKER_ID") ?? "worker",
        leaseMs: env.duration("JOBS_LEASE", 60_000),
        build: env.optional("APP_BUILD_VERSION") ?? "unversioned",
    },
    bus: parseBusConfig(env),
    sepay: parseSepayConfig(env),
    payos: parsePayosConfig(env),
    purchase: { returnBaseUrl: env.optional("PURCHASE_RETURN_BASE_URL") ?? "" },
    entitlement: parseEntitlementConfig(env),
})
