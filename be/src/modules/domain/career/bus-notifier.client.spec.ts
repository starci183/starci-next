import { Test } from "@nestjs/testing"
import { mock, mockEntityManager } from "@starci/jest-preset"
import { CareerNotificationRequestedEvent } from "@modules/events/career"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { BusNotifierClient } from "./bus-notifier.client"

describe("BusNotifierClient", () => {
    it("publishes a CareerNotificationRequestedEvent onto the application bus inside a transaction", async () => {
        const bus = mock<MessageBus>()
        const entityManager = mockEntityManager()
        const moduleRef = await Test.createTestingModule({
            providers: [
                BusNotifierClient,
                { provide: BUS, useValue: bus },
                { provide: CAREER_ENTITY_MANAGER, useValue: entityManager },
            ],
        }).compile()

        const client = moduleRef.get(BusNotifierClient)
        await client.notify("learner-1", "experience.verified", { itemType: "projects.milestone" }, "/experience")

        const dedupeKey = "career.notify:learner-1:experience.verified:/experience"
        expect(bus.publish).toHaveBeenCalledWith(
            CareerNotificationRequestedEvent.create(
                {
                    learnerId: "learner-1",
                    kind: "experience.verified",
                    params: { itemType: "projects.milestone" },
                    link: "/experience",
                },
                dedupeKey,
            ),
            expect.anything(),
            dedupeKey,
        )
    })
})
