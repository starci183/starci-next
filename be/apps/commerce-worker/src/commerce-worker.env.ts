import { parseBusConfig } from "@modules/integrations/bus"
import { type EnvSource, placeholderKeys } from "@modules/platform/config"
import { parseDatabaseConfig } from "@modules/platform/database"
import { parseHttpConfig } from "@modules/platform/http"
import { parseJobsConfig } from "@modules/platform/jobs"
import { parseQueueConfig } from "@modules/platform/queue"
import { parseEntitlementConfig } from "@modules/domain/entitlement"
import type { PurchaseOptions } from "@modules/domain/purchase"
import { parsePayosConfig } from "@modules/integrations/payos"
import { parseSepayConfig } from "@modules/integrations/sepay"
import { parseLoggingConfig } from "@modules/platform/logging"

/** The commerce-worker environment values required before composition. */
export interface CommerceWorkerEnv {
    /** Where the lines of the log go: stdout and stderr, and Loki when the environment declares LOKI_URL. */
    readonly logging: ReturnType<typeof parseLoggingConfig>
    /** The names, never the values, of the outside keys that still hold a stand-in. */
    readonly keysToFill: ReadonlyArray<string>
    /** What the outbound HTTP client trusts beyond Node's bundled certificate authorities. */
    readonly http: ReturnType<typeof parseHttpConfig>
    /** The commerce database connection. */
    readonly database: ReturnType<typeof parseDatabaseConfig>
    /** The BullMQ / Redis queue relay and worker settings. */
    readonly queue: ReturnType<typeof parseQueueConfig>
    /** The fenced jobs runner settings. */
    readonly jobs: ReturnType<typeof parseJobsConfig>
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
    logging: parseLoggingConfig(env, "commerce-worker"),
    keysToFill: placeholderKeys(env),
    http: parseHttpConfig(env),
    database: parseDatabaseConfig(env, "commerce"),
    queue: parseQueueConfig(env),
    jobs: parseJobsConfig(env),
    bus: parseBusConfig(env),
    sepay: parseSepayConfig(env),
    payos: parsePayosConfig(env),
    purchase: { returnBaseUrl: env.optional("PURCHASE_RETURN_BASE_URL") ?? "" },
    entitlement: parseEntitlementConfig(env),
})
