import { Test } from "@nestjs/testing"
import { FakeClock, fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { PROJECT_LEARNER, PROJECT_NOW } from "@tests/fixtures/builders/project.builder"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CLOCK } from "@modules/platform/clock"
import { CAREER_ENTITY_MANAGER } from "@modules/platform/database"
import { BusStreakClient } from "./bus-streak.client"
import { ProjectStreakOutboxService } from "./project-streak-outbox.service"

const RUN_REF = "ci:p:1"

const build = async () => {
    const tx = fakeTransaction(mockEntityManager())
    const bus = mock<MessageBus>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            BusStreakClient,
            ProjectStreakOutboxService,
            { provide: BUS, useValue: bus },
            { provide: CAREER_ENTITY_MANAGER, useValue: tx.em },
            { provide: CLOCK, useValue: new FakeClock(PROJECT_NOW) },
        ],
    }).compile()
    return { client: moduleRef.get(BusStreakClient), bus, tx }
}

describe("BusStreakClient", () => {
    it("puts one accepted run on the career outbox, keyed by its reference so a resend counts once", async () => {
        const { client, bus, tx } = await build()

        await client.recordAction({ learnerId: PROJECT_LEARNER, kind: "project-run", ref: RUN_REF })

        expect(tx.commits).toBe(1)
        expect(bus.publish.mock.calls.map(([event]) => event)).toEqual([
            expect.objectContaining({
                topic: "career.project-run-accepted",
                dedupeKey: `project.run-accepted:${RUN_REF}`,
                payload: { learnerId: PROJECT_LEARNER, runRef: RUN_REF, acceptedAt: PROJECT_NOW.toISOString() },
            }),
        ])
    })

    it("lets a refused outbox reach the caller, which guards and logs it", async () => {
        const { client, bus } = await build()
        bus.publish.mockRejectedValue(new Error("outbox down"))

        await expect(
            client.recordAction({ learnerId: PROJECT_LEARNER, kind: "project-run", ref: RUN_REF }),
        ).rejects.toThrow("outbox down")
    })
})
