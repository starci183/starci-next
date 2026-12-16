import { Test } from "@nestjs/testing"
import { fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CareerNotificationOutboxService } from "./career-notification-outbox.service"

describe("CareerNotificationOutboxService", () => {
    it("publishes a CareerNotificationRequestedEvent inside a transaction", async () => {
        const bus = mock<MessageBus>()
        const em = mockEntityManager()
        const tx = fakeTransaction(em)
        const moduleRef = await Test.createTestingModule({
            providers: [
                CareerNotificationOutboxService,
                { provide: BUS, useValue: bus },
                { provide: CAREER_ENTITY_MANAGER, useValue: em },
            ],
        }).compile()

        await moduleRef.get(CareerNotificationOutboxService).publish({
            learnerId: "learner-1",
            kind: "experience.verified",
            params: { itemType: "projects.milestone" },
            link: "/experience",
        })

        expect(tx.commits).toBe(1)
        expect(bus.publish).toHaveBeenCalledTimes(1)
    })
})
