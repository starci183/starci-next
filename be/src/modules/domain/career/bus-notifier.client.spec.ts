import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { NotificationRequestedEvent } from "@modules/events/notification"
import { APP_BUS, type AppBus } from "@modules/platform/bus"
import { BusNotifierClient } from "./bus-notifier.client"

describe("BusNotifierClient", () => {
    it("publishes a NotificationRequestedEvent onto the application bus", async () => {
        const bus = mock<AppBus>()
        const moduleRef = await Test.createTestingModule({
            providers: [BusNotifierClient, { provide: APP_BUS, useValue: bus }],
        }).compile()

        const client = moduleRef.get(BusNotifierClient)
        await client.notify("learner-1", "experience.verified", { itemType: "projects.milestone" }, "/experience")

        expect(bus.publish).toHaveBeenCalledWith(
            new NotificationRequestedEvent({
                learnerId: "learner-1",
                kind: "experience.verified",
                params: { itemType: "projects.milestone" },
                link: "/experience",
            }),
        )
    })
})
