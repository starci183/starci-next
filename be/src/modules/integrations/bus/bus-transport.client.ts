import {
    EventEmitterTransportAdapter,
    NatsJetStreamTransportAdapter,
    OutboxRelayService,
    type BusAdapterConfig,
    type BusStorePort,
    type MessageTransportAdapter,
    type NatsConnectFn,
} from "@starci/bus"
import type { Logger } from "@modules/platform/logging"
import type { Timer } from "@modules/platform/retry"
import { BusLogEvent } from "./bus.log-events"
import type { AppBusOptions } from "./bus.options"

/** How long the shutdown hooks may take before the process ends without them. */
const SHUTDOWN_GRACE_MS = 10_000

/**
 * Ends the process with a failure. SIGTERM lets the shutdown hooks run; the exit after it is the bound, also where the process is
 * the first one of its container and the signal alone would not stop it.
 */
export const endProcess = (timer: Timer): void => {
    process.exitCode = 1
    timer.schedule(() => process.exit(1), SHUTDOWN_GRACE_MS)
    process.kill(process.pid, "SIGTERM")
}

/** What the transport needs from the app around it. */
export interface BusTransportContext {
    /** Hears of every failure. */
    readonly logger: Logger
    /** Bounds the shutdown that ends the process. */
    readonly timer: Timer
    /** Runs when the transport is lost for good; ends the process unless a spec names something else. */
    readonly onLost?: () => void
    /** Opens the NATS connection; the real one unless a spec names another. */
    readonly connectFn?: NatsConnectFn
}

/**
 * Builds the transport an app is configured with; a NATS failure the transport only reports is logged. A connection that closes for
 * good, or a consumer that ends, without a shutdown ends the process: a worker has no port to probe, so one that stayed up would
 * look healthy and receive nothing.
 */
export const createBusTransport = (
    config: BusAdapterConfig | undefined,
    context: BusTransportContext,
): MessageTransportAdapter => {
    const selected: BusAdapterConfig = config ?? { kind: "event-emitter" }
    switch (selected.kind) {
        case "event-emitter":
            return new EventEmitterTransportAdapter()
        case "nats":
            return new NatsJetStreamTransportAdapter({
                servers: selected.servers,
                stream: selected.stream,
                connectFn: context.connectFn,
                onError: (cause) => {
                    context.logger.error(BusLogEvent.TransportFailed, cause)
                },
                onClosed: (closed) => {
                    context.logger.error(BusLogEvent.TransportClosed, closed.cause, { code: closed.code })
                    if (context.onLost === undefined) endProcess(context.timer)
                    else context.onLost()
                },
            })
        case "custom":
            return selected.transport
    }
}

/** Builds the relay that passes recorded events on; a round that fails is logged and tried again by the next one. */
export const createBusRelay = (
    store: BusStorePort,
    transport: MessageTransportAdapter,
    options: Pick<AppBusOptions, "pollIntervalMs" | "batchSize">,
    logger: Logger,
): OutboxRelayService =>
    new OutboxRelayService(store, transport, {
        pollIntervalMs: options.pollIntervalMs,
        batchSize: options.batchSize,
        onError: (cause) => {
            logger.error(BusLogEvent.RelayFailed, cause)
        },
    })
