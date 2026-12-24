import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { PROJECT_LEARNER, PROJECT_NOW } from "@tests/fixtures/builders/project.builder"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { ProjectStreakOutboxService } from "./project-streak-outbox.service"

const RUN_REF = "ci:project-1:gh-100-1"

const build = async () => {
    const em = mockEntityManager()
    const tx = fakeTransaction(em)
    const bus = mock<MessageBus>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            ProjectStreakOutboxService,
            { provide: BUS, useValue: bus },
            { provide: CAREER_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
        ],
    }).compile()
    return { service: moduleRef.get(ProjectStreakOutboxService), bus, tx }
}

describe("ProjectStreakOutboxService", () => {
    it("puts the accepted run on the career outbox, keyed by the run and dated when it was accepted", async () => {
        const { service, bus, tx } = await build()

        await service.publish(PROJECT_LEARNER, RUN_REF)

        expect(tx.commits).toBe(1)
        expect(bus.publish).toHaveBeenCalledTimes(1)
        expect(bus.publish.mock.calls[0]?.[0]).toMatchObject({
            topic: "career.project-run-accepted",
            version: 1,
            dedupeKey: `project.run-accepted:${RUN_REF}`,
            payload: { learnerId: PROJECT_LEARNER, runRef: RUN_REF, acceptedAt: PROJECT_NOW.toISOString() },
        })
    })

    it("lets a refused publish reach the caller, which logs it and keeps the run", async () => {
        const { service, bus } = await build()
        bus.publish.mockRejectedValue(new Error("outbox down"))

        await expect(
            service.publish(PROJECT_LEARNER, RUN_REF),
        ).rejects.toThrow("outbox down")
    })
})
