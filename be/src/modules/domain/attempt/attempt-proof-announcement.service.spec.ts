import { Test } from "@nestjs/testing"
import { fakeTransaction, mock, mockEntityManager } from "@starci/jest-preset"
import { LEARNER } from "@tests/fixtures/builders/attempt.builder"
import { BUS, type MessageBus } from "@modules/integrations/bus"
import { CORE_ENTITY_MANAGER } from "@modules/platform/database"
import { LOGGER, type Logger } from "@modules/platform/logging"
import { AttemptProofAnnouncementService } from "./attempt-proof-announcement.service"
import { LessonOutcomeLevelEntity } from "./persistence/entities/lesson-outcome-level.entity"

const levelOf = (lessonId: string, outcomeId: string): LessonOutcomeLevelEntity =>
    Object.assign(new LessonOutcomeLevelEntity(), {
        id: `row-${lessonId}-${outcomeId}`,
        learnerId: LEARNER,
        lessonId,
        outcomeId,
        understood: 2,
        proved: 2,
    })

const build = async (rows: ReadonlyArray<LessonOutcomeLevelEntity>) => {
    const em = mockEntityManager({ find: [LessonOutcomeLevelEntity, [...rows]] })
    fakeTransaction(em)
    const bus = mock<MessageBus>()
    const logger = mock<Logger>()
    const moduleRef = await Test.createTestingModule({
        providers: [
            AttemptProofAnnouncementService,
            { provide: CORE_ENTITY_MANAGER, useValue: em },
            { provide: BUS, useValue: bus },
            { provide: LOGGER, useValue: logger },
        ],
    }).compile()
    return { service: moduleRef.get(AttemptProofAnnouncementService), em, bus, logger }
}

describe("AttemptProofAnnouncementService announce", () => {
    it("announces the proved outcomes of the lesson in the caller's transaction", async () => {
        const { service, em, bus } = await build([levelOf("demo-lesson", "o2"), levelOf("demo-lesson", "o1")])

        await service.announce(em, { learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(bus.publish).toHaveBeenCalledTimes(1)
        expect(bus.publish.mock.calls[0]?.[0].payload).toEqual({
            learnerId: LEARNER,
            lessonId: "demo-lesson",
            outcomes: [
                { id: "o1", proved: 2 },
                { id: "o2", proved: 2 },
            ],
        })
        expect(bus.publish.mock.calls[0]?.[1]).toBe(em)
    })

    it("announces nothing when nothing is proved", async () => {
        const { service, em, bus } = await build([])

        await service.announce(em, { learnerId: LEARNER, lessonId: "demo-lesson" })

        expect(bus.publish).not.toHaveBeenCalled()
    })
})

describe("AttemptProofAnnouncementService announceAll", () => {
    it("announces one fact per learner and lesson and answers how many outcomes", async () => {
        const { service, bus, logger } = await build([levelOf("a", "o1"), levelOf("b", "o1"), levelOf("a", "o2")])

        await expect(service.announceAll()).resolves.toBe(3)
        expect(logger.info).toHaveBeenCalledWith("attempt.proofs_announced", { outcomes: 3 })

        expect(bus.publish).toHaveBeenCalledTimes(2)
    })
})
