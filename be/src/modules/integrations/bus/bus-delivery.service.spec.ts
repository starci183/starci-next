import { mock } from "@starci/jest-preset"
import { Test } from "@nestjs/testing"
import {
    BusConsumerRegistry,
    InboxDeduplicator,
    type MessageConsumer,
    type MessageDelivery,
    type MessageSubscription,
} from "@starci/bus"
import type { EventClass, EventConsumer } from "@modules/platform/event-bus"
import { CORRELATION_RUNNER, type CorrelationRunner } from "@modules/platform/logging"
import { BusDeliveryService } from "./bus-delivery.service"

interface SamplePayload {
    readonly id: string
}

const SampleEvent: EventClass<SamplePayload> = {
    eventName: "test.events.v1",
    definition: {
        topic: "test.events.v1",
        parse: (raw: unknown): SamplePayload => {
            if (typeof raw === "object" && raw !== null && "id" in raw && typeof raw.id === "string") {
                return { id: raw.id }
            }
            return { id: "" }
        },
    },
}

describe("BusDeliveryService", () => {
    it("registers a consumer that parses payloads, deduplicates through inbox, and acks delivery", async () => {
        const inbox = mock<InboxDeduplicator>()
        inbox.runOnce.mockImplementation(async (_tx, _consumer, _id, work) => {
            const result = await work(undefined)
            return { executed: true, result }
        })
        const registered: Array<MessageConsumer<object>> = []
        const registry = mock<BusConsumerRegistry>()
        registry.register.mockImplementation((consumer) => {
            registered.push(consumer)
            return Promise.resolve(mock<MessageSubscription>())
        })
        const correlation = mock<CorrelationRunner>()
        correlation.run.mockImplementation((_id, work) => work())
        const moduleRef = await Test.createTestingModule({
            providers: [
                BusDeliveryService,
                { provide: InboxDeduplicator, useValue: inbox },
                { provide: BusConsumerRegistry, useValue: registry },
                { provide: CORRELATION_RUNNER, useValue: correlation },
            ],
        }).compile()

        const handled: Array<string> = []
        const registration: EventConsumer<SamplePayload> = {
            name: "test-consumer",
            event: SampleEvent,
            handle: ({ eventId }) => {
                handled.push(eventId)
                return Promise.resolve()
            },
        }
        await moduleRef.get(BusDeliveryService).register(registration)

        expect(registered).toHaveLength(1)
        const delivery = mock<MessageDelivery<SamplePayload>>({
            envelope: {
                id: "evt-1",
                topic: "test.events.v1",
                version: 1,
                dedupeKey: "evt-1",
                correlationId: "corr-1",
                payload: { id: "a1" },
                occurredAt: "2026-01-01T00:00:00.000Z",
            },
        })
        delivery.ack.mockResolvedValue(undefined)
        await registered[0]?.handle(delivery)

        expect(handled).toEqual(["evt-1"])
        expect(correlation.run).toHaveBeenCalledWith("corr-1", expect.any(Function))
        expect(delivery.ack).toHaveBeenCalledTimes(1)
        expect(delivery.nack).not.toHaveBeenCalled()
    })
})
