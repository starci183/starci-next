import type { EnvSource } from "@modules/platform/config"

const BUS_TRANSPORTS: ReadonlyArray<"event-emitter" | "nats"> = ["event-emitter", "nats"]
const DEFAULT_POLL_INTERVAL_MS = 250
const DEFAULT_BATCH_SIZE = 50
const DEFAULT_NATS_STREAM = "STARCI_EVENTS"

/** In-process EventEmitter bus transport configuration. */
export interface EventEmitterBusAdapterConfig {
    /** Transport discriminator. */
    readonly kind: "event-emitter"
}

/** NATS JetStream bus transport configuration. */
export interface NatsBusAdapterConfig {
    /** Transport discriminator. */
    readonly kind: "nats"
    /** NATS server URLs. */
    readonly servers: ReadonlyArray<string>
    /** JetStream stream name. */
    readonly stream: string
}

/** Environment-configured bus transport adapter (excludes programmatic custom transports). */
export type EnvBusAdapterConfig = EventEmitterBusAdapterConfig | NatsBusAdapterConfig

/** Bus configuration parsed from environment variables; `connection`, `schema`, `outboxOnly`, and `isGlobal` are chosen by the app root. */
export interface AppBusConfig {
    /** Selected transport adapter from environment variables. */
    readonly adapter: EnvBusAdapterConfig
    /** Outbox relay polling interval in milliseconds. */
    readonly pollIntervalMs: number
    /** Maximum outbox rows claimed per relay batch. */
    readonly batchSize: number
}

const parseServers = (raw: string): ReadonlyArray<string> =>
    raw
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)

const parseAdapter = (env: EnvSource): EnvBusAdapterConfig => {
    const kind = env.has("BUS_TRANSPORT") ? env.enum("BUS_TRANSPORT", BUS_TRANSPORTS) : "event-emitter"
    if (kind === "nats") {
        const servers = parseServers(env.string("BUS_NATS_SERVERS"))
        const stream = env.optional("BUS_NATS_STREAM") ?? DEFAULT_NATS_STREAM
        return { kind: "nats", servers, stream }
    }
    return { kind: "event-emitter" }
}

/** Reads `@starci/bus` transport and relay configuration from environment variables. */
export const parseBusConfig = (env: EnvSource): AppBusConfig => ({
    adapter: parseAdapter(env),
    pollIntervalMs: env.int("BUS_POLL_INTERVAL_MS", DEFAULT_POLL_INTERVAL_MS),
    batchSize: env.int("BUS_BATCH_SIZE", DEFAULT_BATCH_SIZE),
})
