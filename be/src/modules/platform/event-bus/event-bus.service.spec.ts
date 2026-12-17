import "reflect-metadata"
import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { isRecord } from "@modules/platform/primitives"
import { BUS, BUS_ERROR_CODES, BusError, defineEvent, type MessageBus } from "./event-bus.contracts"
import { EventBusService } from "./event-bus.service"

interface SampleEventPayload {
    readonly id: string
}

const SAMPLE_EVENT = defineEvent<SampleEventPayload>({
    topic: "platform.sample-emitted",
    version: 1,
    parse: (raw: unknown): SampleEventPayload => {
        if (!isRecord(raw) || typeof raw["id"] !== "string") {
            throw new BusError(BUS_ERROR_CODES.PayloadInvalid)
        }
        return { id: raw["id"] }
    },
})

describe("EventBusService", () => {
    it("resolves when the underlying MessageBus publishes the typed event", async () => {
        const bus = mock<MessageBus>()
        bus.publish.mockResolvedValue()
        const moduleRef = await Test.createTestingModule({
            providers: [EventBusService, { provide: BUS, useValue: bus }],
        }).compile()
        const subject = moduleRef.get(EventBusService)

        await expect(
            subject.publish(SAMPLE_EVENT.create({ id: "sample-1" }, "dedupe-1"), {}, "corr-1"),
        ).resolves.toBeUndefined()
    })

    it("propagates bus publish refusals to the caller", async () => {
        const bus = mock<MessageBus>()
        bus.publish.mockRejectedValue(new BusError(BUS_ERROR_CODES.PayloadInvalid))
        const moduleRef = await Test.createTestingModule({
            providers: [EventBusService, { provide: BUS, useValue: bus }],
        }).compile()
        const subject = moduleRef.get(EventBusService)

        await expect(
            subject.publish(SAMPLE_EVENT.create({ id: "sample-2" }, "dedupe-2"), {}, "corr-2"),
        ).rejects.toMatchObject({
            code: BUS_ERROR_CODES.PayloadInvalid,
        })
    })
})
