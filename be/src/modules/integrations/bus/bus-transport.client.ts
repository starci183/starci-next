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
import { BusLogEvent } from "./bus.log-events"
import type { AppBusOptions } from "./bus.options"

/** What the transport needs from the app around it. */
export interface BusTransportContext {
    /** Hears of every failure. */
    readonly logger: Logger
    /** Opens the NATS connection; the real one unless a spec names another. */
    readonly connectFn?: NatsConnectFn
}

/** Builds the transport an app is configured with; a NATS failure the transport only reports is logged. */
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
