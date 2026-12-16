import type { BusAdapterConfig } from "@starci/bus"
import type { EnvSource } from "@modules/platform/config"
import type { AppBusOptions } from "./bus.options"

const BUS_TRANSPORTS: ReadonlyArray<"event-emitter" | "nats"> = ["event-emitter", "nats"]
const DEFAULT_POLL_INTERVAL_MS = 250
const DEFAULT_BATCH_SIZE = 50
const DEFAULT_NATS_STREAM = "STARCI_EVENTS"

/** Bus configuration parsed from environment variables; `connection`, `schema`, `outboxOnly`, and `isGlobal` are chosen by the app root. */
export type AppBusConfig = Pick<AppBusOptions, "adapter" | "pollIntervalMs" | "batchSize">

const parseServers = (raw: string): ReadonlyArray<string> =>
    raw
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)

const parseAdapter = (env: EnvSource): BusAdapterConfig => {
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
