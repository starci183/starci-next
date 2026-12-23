import { Test } from "@nestjs/testing"
import {
    BUS_TRANSPORT,
    OutboxRelayService,
    type BusOutboxRow,
    type BusStorePort,
    type MessageTransportAdapter,
    type NatsConnectionLike,
    type NatsMessageLike,
} from "@starci/bus"
import { mock } from "@starci/jest-preset"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { createBusRelay, createBusTransport } from "./bus-transport.client"
import { BusLogEvent } from "./bus.log-events"

const ROW: BusOutboxRow = {
    id: "0190a000-0000-7000-8000-000000000001",
    topic: "commerce.entitlement-granted",
    version: 1,
    payload: {},
    dedupeKey: "spec-1",
    correlationId: "spec",
    occurredAt: "2026-12-01T00:00:00.000Z",
}

/** A promise and the call that settles it. */
const signal = () => {
    const waiting: Array<() => void> = []
    const settled = new Promise<void>((resolve) => {
        waiting.push(resolve)
    })
    return {
        settled,
        settle: () => {
            waiting.forEach((resume) => {
                resume()
            })
        },
    }
}

/** The messages of a consumer: the given ones, then none until it is told to end. */
async function* messagesUntil(
    messages: ReadonlyArray<NatsMessageLike>,
    ended: Promise<void>,
): AsyncGenerator<NatsMessageLike> {
    yield* messages
    await ended
}

/** The real NATS adapter over a connection of the spec, with one consumer that is handed the messages. */
const build = async (messages: ReadonlyArray<NatsMessageLike> = []) => {
    const connection = signal()
    const consumer = signal()
    const nats: NatsConnectionLike = {
        jetstream: () => ({
            publish: () => Promise.resolve(),
            getConsumer: () =>
                Promise.resolve({
                    consume: () =>
                        Promise.resolve(
                            Object.assign(messagesUntil(messages, consumer.settled), { stop: consumer.settle }),
                        ),
                }),
        }),
        close: () => {
            connection.settle()
            return Promise.resolve()
        },
    }
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            { provide: LOGGER, useValue: logger },
            {
                provide: BUS_TRANSPORT,
                useFactory: (): MessageTransportAdapter =>
                    createBusTransport(
                        { kind: "nats", servers: ["nats://bus.test:4222"], stream: "SPEC" },
                        { logger, connectFn: () => Promise.resolve(nats) },
                    ),
            },
        ],
    }).compile()
    const transport = moduleRef.get<MessageTransportAdapter>(BUS_TRANSPORT)
    await transport.connect?.()
    const received: Array<string> = []
    await transport.subscribe(ROW.topic, "spec-consumer", ({ envelope }) => {
        received.push(envelope.dedupeKey)
        return Promise.resolve()
    })
    return { transport, connection, consumer, logger, received }
}

/** Lets everything that is already settled run. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve))

describe("createBusTransport", () => {
    it("logs a message nobody can read and still hands over the next one", async () => {
        const unreadable = mock<NatsMessageLike>({ data: new TextEncoder().encode("no json") })
        const readable = mock<NatsMessageLike>({ data: new TextEncoder().encode(JSON.stringify(ROW)) })

        const { transport, logger, received } = await build([unreadable, readable])
        await settled()

        expect(received).toEqual(["spec-1"])
        expect(unreadable.term).toHaveBeenCalledTimes(1)
        expect(logger.error).toHaveBeenCalledWith(BusLogEvent.TransportFailed, expect.any(SyntaxError))
        await transport.close?.()
    })
})

describe("createBusRelay", () => {
    it("logs a round that could not be passed on, and the next round passes the event on", async () => {
        const failure = new Error("nats is away")
        const store = mock<BusStorePort>()
        store.readPending.mockRejectedValueOnce(failure).mockResolvedValueOnce([ROW])
        const logger = mock<Logger>()
        const moduleRef = await Test.createTestingModule({
            providers: [
                {
                    provide: OutboxRelayService,
                    useFactory: (): OutboxRelayService =>
                        createBusRelay(store, mock<MessageTransportAdapter>(), {}, logger),
                },
            ],
        }).compile()

        const relay = moduleRef.get(OutboxRelayService)
        relay.nudge()
        await settled()

        expect(logger.error).toHaveBeenCalledWith(BusLogEvent.RelayFailed, failure)
        await expect(relay.drainOnce()).resolves.toBe(1)
    })
})
