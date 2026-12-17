import { Test } from "@nestjs/testing"
import { mock } from "@starci/jest-preset"
import { BusNotifierClient } from "./bus-notifier.client"
import { CareerNotificationOutboxService } from "./career-notification-outbox.service"

describe("BusNotifierClient", () => {
    it("delegates publishing a CareerNotificationRequestedEvent to the outbox service", async () => {
        const outbox = mock<CareerNotificationOutboxService>()
        outbox.publish.mockResolvedValue(undefined)
        const moduleRef = await Test.createTestingModule({
            providers: [
                BusNotifierClient,
                { provide: CareerNotificationOutboxService, useValue: outbox },
            ],
        }).compile()

        const result = await moduleRef
            .get(BusNotifierClient)
            .notify("learner-1", "experience.verified", { itemType: "projects.milestone" }, "/experience")

        expect(result).toBeUndefined()
        expect(outbox.publish).toHaveBeenCalledWith({
            learnerId: "learner-1",
            kind: "experience.verified",
            params: { itemType: "projects.milestone" },
            link: "/experience",
        })
    })
})
